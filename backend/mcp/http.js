const { SSEServerTransport } = require('@modelcontextprotocol/sdk/server/sse.js');
const { createMcpServer } = require('./serverFactory');

const activeTransports = new Map();
const DEFAULT_MCP_KEY = 'pmo_mcp_secret_key_2026_change_in_prod';
const UNAUTHORIZED_MSG = 'Acceso no autorizado al servidor MCP de PMO Control Tower. API Key no válida o ausente.';

function isProdOrPre() {
  return process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'pre';
}

function getMcpScopedKeys() {
  const scopedKeysEnv = process.env.MCP_SCOPED_KEYS;
  if (!scopedKeysEnv) return {};
  try {
    return JSON.parse(scopedKeysEnv);
  } catch (e) {
    const map = {};
    scopedKeysEnv.split(',').forEach(pair => {
      const [k, v] = pair.split(':').map(s => s.trim());
      if (k && v) map[k] = Number(v);
    });
    return map;
  }
}

function hasMcpKeysConfigured() {
  return Boolean(process.env.MCP_API_KEY) || Object.keys(getMcpScopedKeys()).length > 0;
}

// Fail-fast en arranque (mismo patrón que config/jwt.js): PRE/PROD exigen clave MCP real.
function assertMcpAuthConfig() {
  if (isProdOrPre()) {
    if (!hasMcpKeysConfigured() || process.env.MCP_API_KEY === DEFAULT_MCP_KEY) {
      throw new Error('❌ ERROR CRÍTICO DE SEGURIDAD: MCP_API_KEY/MCP_SCOPED_KEYS no están configuradas o usan la clave por defecto en un entorno de producción/PRE. El servidor MCP quedaría abierto.');
    }
  } else if (!hasMcpKeysConfigured()) {
    console.warn('⚠️  MCP: sin MCP_API_KEY ni MCP_SCOPED_KEYS. El servidor MCP está abierto (solo permitido en desarrollo/test).');
  }
}

function verifyMcpApiKey(req, res, next) {
  const expectedGlobalKey = process.env.MCP_API_KEY;
  const scopedKeys = getMcpScopedKeys();

  const authHeader = req.headers['authorization'];
  const apiKeyQuery = req.query.api_key;
  
  let providedKey = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    providedKey = authHeader.split(' ')[1];
  } else if (apiKeyQuery) {
    providedKey = apiKeyQuery;
  }

  // Bypass key requirement if no keys configured in env (development/test only, never in PRE/PROD)
  if (!expectedGlobalKey && Object.keys(scopedKeys).length === 0) {
    if (isProdOrPre()) {
      return res.status(401).json({ error: UNAUTHORIZED_MSG });
    }
    const explicitAmbitoId = req.headers['x-ambito-id'] || req.query.ambito_id;
    req.mcpScope = explicitAmbitoId 
      ? { isGlobal: false, id_ambito: Number(explicitAmbitoId) }
      : { isGlobal: true, id_ambito: null };
    return next();
  }

  if (!providedKey) {
    return res.status(401).json({ error: UNAUTHORIZED_MSG });
  }

  // Global key match
  if (expectedGlobalKey && providedKey === expectedGlobalKey) {
    const explicitAmbitoId = req.headers['x-ambito-id'] || req.query.ambito_id;
    req.mcpScope = explicitAmbitoId 
      ? { isGlobal: false, id_ambito: Number(explicitAmbitoId) }
      : { isGlobal: true, id_ambito: null };
    return next();
  }

  // Scoped key match
  if (scopedKeys[providedKey]) {
    req.mcpScope = {
      isGlobal: false,
      id_ambito: Number(scopedKeys[providedKey])
    };
    return next();
  }

  return res.status(401).json({ error: UNAUTHORIZED_MSG });
}

function registerMcpHttpRoutes(app) {
  assertMcpAuthConfig();

  // 1. Endpoint SSE para abrir la conexión MCP persistente
  app.get('/mcp/sse', verifyMcpApiKey, async (req, res) => {
    const server = createMcpServer(req.mcpScope);
    const transport = new SSEServerTransport('/mcp/messages', res);
    
    activeTransports.set(transport.sessionId, { server, transport, mcpScope: req.mcpScope });
    
    req.on('close', () => {
      activeTransports.delete(transport.sessionId);
    });

    await server.connect(transport);
  });

  // 2. Endpoint POST para enviar mensajes/consultas RPC a la sesión SSE
  app.post('/mcp/messages', verifyMcpApiKey, async (req, res) => {
    const sessionId = req.query.sessionId;
    const session = activeTransports.get(sessionId);

    if (!session) {
      return res.status(404).json({ error: 'Sesión MCP no encontrada o expirada' });
    }

    await session.transport.handlePostMessage(req, res, req.body);
  });
}

module.exports = { registerMcpHttpRoutes, verifyMcpApiKey, assertMcpAuthConfig };
