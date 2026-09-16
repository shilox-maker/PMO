'use strict';
const { Op } = require('sequelize');
const { v7: uuidv7 } = require('uuid');
const { ActiveSessions, Usuarios, Ambitos } = require('../models/index');
const logger = require('../config/logger');

// In-memory throttling cache: Map<key, { id_sesion, lastDbWrite, lastSeen, ruta, id_ambito }>
const sessionCache = new Map();
const THROTTLE_MS = 30 * 1000; // 30 seconds between database write touches for identical route/context

/**
 * Friendly device / browser detector from User-Agent string
 */
function parseUserAgent(uaString = '') {
  if (!uaString) return 'Desconocido';

  let os = 'Desconocido';
  if (/iphone|ipad|ipod/i.test(uaString)) os = 'iOS';
  else if (/windows/i.test(uaString)) os = 'Windows';
  else if (/macintosh|mac os x/i.test(uaString)) os = 'macOS';
  else if (/android/i.test(uaString)) os = 'Android';
  else if (/linux/i.test(uaString)) os = 'Linux';

  let browser = 'Navegador';
  if (/edg\//i.test(uaString)) browser = 'Edge';
  else if (/chrome|crios/i.test(uaString) && !/edg\//i.test(uaString) && !/opr\//i.test(uaString)) browser = 'Chrome';
  else if (/safari/i.test(uaString) && !/chrome|crios/i.test(uaString) && !/android/i.test(uaString)) browser = 'Safari';
  else if (/firefox|fxios/i.test(uaString)) browser = 'Firefox';
  else if (/opr\/|opera/i.test(uaString)) browser = 'Opera';

  return `${os} · ${browser}`;
}

/**
 * Extract and sanitize client IP from request (stripping ephemeral ports and IPv6 mapped prefixes)
 */
function extractClientIp(req) {
  if (!req) return '127.0.0.1';
  const getHeader = (h) => (req.get ? req.get(h) : (req.headers && (req.headers[h] || req.headers[h.toLowerCase()])));
  const forwarded = getHeader('x-forwarded-for');
  let rawIp = '';
  if (forwarded) {
    const list = forwarded.split(',');
    rawIp = list[0].trim();
  } else {
    rawIp = req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || '127.0.0.1';
  }

  if (typeof rawIp === 'string') {
    rawIp = rawIp.trim();
    // Strip ::ffff: prefix from IPv4-mapped IPv6
    if (rawIp.startsWith('::ffff:')) {
      rawIp = rawIp.substring(7);
    }
    // Strip ephemeral client port e.g. 188.85.166.18:60945 -> 188.85.166.18
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$/.test(rawIp)) {
      rawIp = rawIp.split(':')[0];
    } else if (/^\[([a-fA-F0-9:]+)\]:\d+$/.test(rawIp)) {
      rawIp = rawIp.replace(/^\[([a-fA-F0-9:]+)\]:\d+$/, '$1');
    }
  }

  return rawIp || '127.0.0.1';
}

const INTERNAL_POLLING_PATHS = [
  '/api/admin/active-sessions',
  '/api/maintenance',
  '/api/health',
  '/api/auth/verify',
  '/api/auth/heartbeat',
  '/api/pms'
];

/**
 * Record or touch active user activity
 */
async function recordActivity(userId, req, extraData = {}) {
  if (!userId) return null;

  try {
    const ip = extractClientIp(req);
    const getHeader = (h) => (req.get ? req.get(h) : (req.headers && (req.headers[h] || req.headers[h.toLowerCase()])));
    const ua = getHeader('user-agent') || '';
    const dispositivo = parseUserAgent(ua);
    const incomingPath = req.originalUrl || req.path || '/';
    const isInternalPolling = INTERNAL_POLLING_PATHS.some(p => incomingPath.startsWith(p));
    
    let ruta = extraData.currentRoute || extraData.ruta;
    if (!ruta && !isInternalPolling) {
      ruta = incomingPath;
    }

    const headerAmbito = getHeader('x-ambito-id');
    const id_ambito = extraData.id_ambito || (headerAmbito && headerAmbito !== 'ALL' && !isNaN(Number(headerAmbito)) ? Number(headerAmbito) : null);

    const cacheKey = `${userId}_${ip}_${dispositivo}`;
    const now = new Date();
    const nowTime = now.getTime();

    const cached = sessionCache.get(cacheKey);

    // If cached, within throttle window and route/ambito haven't changed, update only memory
    if (cached && (nowTime - cached.lastDbWrite < THROTTLE_MS)) {
      if (!ruta || cached.ruta === ruta) {
        cached.lastSeen = nowTime;
        return cached.id_sesion;
      }
    }

    // Find all existing sessions for this user, IP and device to deduplicate
    const matchingSessions = await ActiveSessions.findAll({
      where: {
        id_usuario: userId,
        ip_address: ip,
        dispositivo
      },
      order: [['ultimo_acceso', 'DESC']]
    });

    let session = null;
    if (matchingSessions.length > 0) {
      session = matchingSessions[0];
      const targetRuta = ruta || session.ultima_ruta || '/';

      await session.update({
        ultimo_acceso: now,
        ultima_ruta: targetRuta,
        id_ambito: id_ambito || session.id_ambito,
        user_agent: ua.substring(0, 500)
      });

      // Purge any duplicate older sessions for the same user/ip/device
      if (matchingSessions.length > 1) {
        const duplicateIds = matchingSessions.slice(1).map(s => s.id_sesion);
        await ActiveSessions.destroy({
          where: { id_sesion: { [Op.in]: duplicateIds } }
        }).catch(() => {});
      }
    } else {
      session = await ActiveSessions.create({
        id_sesion: uuidv7(),
        id_usuario: userId,
        ip_address: ip,
        user_agent: ua.substring(0, 500),
        dispositivo,
        ultima_ruta: ruta || '/',
        id_ambito: id_ambito,
        primera_conexion: now,
        ultimo_acceso: now
      });
    }

    sessionCache.set(cacheKey, {
      id_sesion: session.id_sesion,
      lastDbWrite: nowTime,
      lastSeen: nowTime,
      ruta: session.ultima_ruta,
      id_ambito
    });

    return session.id_sesion;
  } catch (err) {
    logger.warn('⚠️ [SessionTracker] Error al registrar actividad de sesión: %s', err.message);
    return null;
  }
}

/**
 * Retrieve active sessions list with metrics
 * thresholdMinutes: window to consider a session active/idle (default: 30 minutes)
 */
async function getActiveSessions(thresholdMinutes = 30) {
  const now = new Date();
  const cutoffDate = new Date(now.getTime() - thresholdMinutes * 60 * 1000);
  const activeNowThreshold = 5 * 60 * 1000; // < 5 minutes = Active

  const rawSessions = await ActiveSessions.findAll({
    where: {
      ultimo_acceso: {
        [Op.gte]: cutoffDate
      }
    },
    include: [
      {
        model: Usuarios,
        as: 'Usuario',
        attributes: ['id_usuario', 'nombre', 'apellidos', 'correo', 'perfil', 'activo']
      },
      {
        model: Ambitos,
        as: 'Ambito',
        attributes: ['id_ambito', 'nombre', 'code']
      }
    ],
    order: [['ultimo_acceso', 'DESC']]
  });

  // Deduplicate in memory by user + device + sanitized IP to guarantee exactly 1 row per device
  const seenKeys = new Set();
  const uniqueRawSessions = [];
  const duplicateIdsToClean = [];

  for (const sess of rawSessions) {
    const cleanIp = extractClientIp({ headers: { 'x-forwarded-for': sess.ip_address } });
    const key = `${sess.id_usuario}_${cleanIp}_${sess.dispositivo}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueRawSessions.push(sess);
    } else {
      duplicateIdsToClean.push(sess.id_sesion);
    }
  }

  // Asynchronously purge duplicates from DB in background
  if (duplicateIdsToClean.length > 0) {
    ActiveSessions.destroy({
      where: { id_sesion: { [Op.in]: duplicateIdsToClean } }
    }).catch(() => {});
  }

  let activeCount = 0;
  let idleCount = 0;

  const sessions = uniqueRawSessions.map(sess => {
    const sessDate = new Date(sess.ultimo_acceso);
    const diffMs = now.getTime() - sessDate.getTime();
    const diffMinutes = Math.floor(diffMs / (60 * 1000));

    let estado = 'active';
    if (diffMs > activeNowThreshold) {
      estado = 'idle';
      idleCount++;
    } else {
      activeCount++;
    }

    const cleanIp = extractClientIp({ headers: { 'x-forwarded-for': sess.ip_address } });

    return {
      id_sesion: sess.id_sesion,
      id_usuario: sess.id_usuario,
      nombre_completo: sess.Usuario ? `${sess.Usuario.nombre} ${sess.Usuario.apellidos || ''}`.trim() : 'Usuario Desconocido',
      correo: sess.Usuario?.correo || '',
      perfil: sess.Usuario?.perfil || 'PM',
      activo: sess.Usuario?.activo ?? true,
      ambito: sess.Ambito ? { id_ambito: sess.Ambito.id_ambito, nombre: sess.Ambito.nombre, code: sess.Ambito.code } : null,
      ip_address: cleanIp,
      dispositivo: sess.dispositivo,
      user_agent: sess.user_agent,
      ultima_ruta: sess.ultima_ruta,
      primera_conexion: sess.primera_conexion,
      ultimo_acceso: sess.ultimo_acceso,
      estado,
      minutos_inactivo: diffMinutes
    };
  });

  return {
    total_count: sessions.length,
    active_count: activeCount,
    idle_count: idleCount,
    sessions
  };
}

/**
 * Remove a specific session by ID
 */
async function removeSession(sessionId) {
  try {
    const deleted = await ActiveSessions.destroy({
      where: { id_sesion: sessionId }
    });

    // Clean from in-memory cache
    for (const [key, val] of sessionCache.entries()) {
      if (val.id_sesion === sessionId) {
        sessionCache.delete(key);
      }
    }

    return deleted > 0;
  } catch (err) {
    logger.warn('⚠️ [SessionTracker] Error al eliminar sesión: %s', err.message);
    return false;
  }
}

/**
 * Close session for a user on explicit logout
 */
async function closeUserSessions(userId, req) {
  if (!userId) return;
  try {
    const ip = extractClientIp(req);
    const ua = (req.headers && req.headers['user-agent']) || '';
    const dispositivo = parseUserAgent(ua);
    const cacheKey = `${userId}_${ip}_${dispositivo}`;

    sessionCache.delete(cacheKey);

    await ActiveSessions.destroy({
      where: {
        id_usuario: userId,
        ip_address: ip
      }
    });
  } catch (err) {
    logger.warn('⚠️ [SessionTracker] Error al cerrar sesiones de usuario: %s', err.message);
  }
}

/**
 * Clean up old sessions (> 2 days)
 */
async function cleanupStaleSessions(days = 2) {
  try {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const count = await ActiveSessions.destroy({
      where: {
        ultimo_acceso: {
          [Op.lt]: cutoff
        }
      }
    });
    if (count > 0) {
      logger.info(`🧹 [SessionTracker] Se purgaron ${count} sesiones antiguas inactivas.`);
    }
  } catch (err) {
    logger.warn('⚠️ [SessionTracker] Error al purgar sesiones antiguas: %s', err.message);
  }
}

module.exports = {
  recordActivity,
  getActiveSessions,
  removeSession,
  closeUserSessions,
  cleanupStaleSessions,
  parseUserAgent,
  extractClientIp
};
