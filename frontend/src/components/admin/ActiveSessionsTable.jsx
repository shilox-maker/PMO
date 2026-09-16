import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Users, 
  Activity, 
  Clock, 
  RefreshCw, 
  Laptop, 
  Smartphone, 
  Monitor, 
  Globe, 
  LogOut, 
  Search, 
  Building2, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle,
  Eye
} from 'lucide-react';

export default function ActiveSessionsTable({ getAuthHeaders, onSessionsUpdate }) {
  const { t } = useTranslation();
  const [sessionsData, setSessionsData] = useState({
    total_count: 0,
    active_count: 0,
    idle_count: 0,
    sessions: []
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(30); // in seconds, 0 = off
  const [closingId, setClosingId] = useState(null);

  const fetchSessions = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/active-sessions`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setSessionsData(data);
        if (onSessionsUpdate) {
          onSessionsUpdate(data);
        }
      }
    } catch (err) {
      console.error('Error al cargar sesiones activas:', err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, [getAuthHeaders, onSessionsUpdate]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Auto-refresh timer
  useEffect(() => {
    if (!autoRefreshInterval || autoRefreshInterval <= 0) return;
    const interval = setInterval(() => {
      fetchSessions();
    }, autoRefreshInterval * 1000);
    return () => clearInterval(interval);
  }, [autoRefreshInterval, fetchSessions]);

  const handleCloseSession = async (sessionId, userName) => {
    const confirmMsg = t(
      'adminPanel.sessions.confirmDisconnect', 
      '¿Estás seguro de que deseas desconectar y cerrar la sesión de {{name}}?', 
      { name: userName }
    );
    if (!window.confirm(confirmMsg)) return;

    setClosingId(sessionId);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/active-sessions/${sessionId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        await fetchSessions(true);
      }
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
    } finally {
      setClosingId(null);
    }
  };

  const getDeviceIcon = (dispositivo = '') => {
    const lower = dispositivo.toLowerCase();
    if (lower.includes('ios') || lower.includes('android') || lower.includes('mobile')) {
      return <Smartphone size={16} className="text-primary" />;
    }
    if (lower.includes('macos') || lower.includes('macintosh')) {
      return <Laptop size={16} className="text-primary" />;
    }
    if (lower.includes('windows') || lower.includes('linux')) {
      return <Monitor size={16} className="text-primary" />;
    }
    return <Globe size={16} className="text-primary" />;
  };

  const getProfileBadgeStyle = (perfil) => {
    switch (perfil) {
      case 'ADMINISTRADOR':
        return {
          background: 'rgba(168, 85, 247, 0.15)',
          color: '#c084fc',
          border: '1px solid rgba(168, 85, 247, 0.3)'
        };
      case 'DIRECTOR_GENERAL':
      case 'DIRECTOR':
        return {
          background: 'rgba(99, 102, 241, 0.15)',
          color: '#818cf8',
          border: '1px solid rgba(99, 102, 241, 0.3)'
        };
      case 'SOLO_LECTURA':
        return {
          background: 'rgba(156, 163, 175, 0.15)',
          color: '#9ca3af',
          border: '1px solid rgba(156, 163, 175, 0.3)'
        };
      case 'PM':
      default:
        return {
          background: 'rgba(59, 130, 246, 0.15)',
          color: '#60a5fa',
          border: '1px solid rgba(59, 130, 246, 0.3)'
        };
    }
  };

  const formatRelativeTime = (minutos) => {
    if (minutos === 0) return t('adminPanel.sessions.justNow', 'Activo ahora');
    if (minutos === 1) return t('adminPanel.sessions.oneMinuteAgo', 'Hace 1 min');
    if (minutos < 60) return t('adminPanel.sessions.minutesAgo', 'Hace {{min}} min', { min: minutos });
    const hours = Math.floor(minutos / 60);
    return t('adminPanel.sessions.hoursAgo', 'Hace {{hours}} h', { hours });
  };

  const formatTimeOnly = (dateStr) => {
    if (!dateStr) return '--:--';
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '--:--';
    }
  };

  const formatLocation = (ruta = '/') => {
    if (!ruta || ruta === '/') return t('adminPanel.sessions.locDashboard', 'Inicio / Dashboard');
    if (ruta.startsWith('/admin')) return t('adminPanel.sessions.locAdmin', 'Panel de Administración');
    if (ruta.startsWith('/projects') || ruta.startsWith('/proyectos')) return t('adminPanel.sessions.locProjects', 'Proyectos');
    if (ruta.startsWith('/portfolio')) return t('adminPanel.sessions.locPortfolio', 'Dashboard Portfolio');
    if (ruta.startsWith('/vendor') || ruta.startsWith('/proveedores')) return t('adminPanel.sessions.locVendors', 'Socios Tecnológicos');
    if (ruta.startsWith('/lessons') || ruta.startsWith('/lecciones')) return t('adminPanel.sessions.locLessons', 'Lecciones Aprendidas');
    if (ruta.startsWith('/timeline')) return t('adminPanel.sessions.locTimeline', 'Timeline');
    if (ruta.startsWith('/api/')) {
      const clean = ruta.replace('/api/', '');
      return `API: ${clean.split('/')[0]}`;
    }
    return ruta;
  };

  const filteredSessions = sessionsData.sessions.filter(sess => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const locText = formatLocation(sess.ultima_ruta).toLowerCase();
    return (
      (sess.nombre_completo && sess.nombre_completo.toLowerCase().includes(term)) ||
      (sess.correo && sess.correo.toLowerCase().includes(term)) ||
      (sess.perfil && sess.perfil.toLowerCase().includes(term)) ||
      (sess.ip_address && sess.ip_address.includes(term)) ||
      (sess.dispositivo && sess.dispositivo.toLowerCase().includes(term)) ||
      (sess.ambito?.nombre && sess.ambito.nombre.toLowerCase().includes(term)) ||
      (sess.ultima_ruta && sess.ultima_ruta.toLowerCase().includes(term)) ||
      locText.includes(term)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 32 }}>
      {/* Header & Metric Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 16
      }}>
        {/* KPI Active Now */}
        <div className="glass-panel" style={{
          padding: '16px 20px',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(16, 185, 129, 0.03))',
          border: '1px solid rgba(16, 185, 129, 0.25)'
        }}>
          <div style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(16, 185, 129, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#10b981',
            flexShrink: 0
          }}>
            <Activity size={22} className="animate-pulse" />
          </div>
          <div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#10b981', lineHeight: 1.1 }}>
              {sessionsData.active_count}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--md-sys-color-outline)', fontWeight: 600, marginTop: 2 }}>
              {t('adminPanel.sessions.activeNow', 'Conectados ahora (< 5 min)')}
            </div>
          </div>
        </div>

        {/* KPI Idle */}
        <div className="glass-panel" style={{
          padding: '16px 20px',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(245, 158, 11, 0.03))',
          border: '1px solid rgba(245, 158, 11, 0.25)'
        }}>
          <div style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(245, 158, 11, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#f59e0b',
            flexShrink: 0
          }}>
            <Clock size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#f59e0b', lineHeight: 1.1 }}>
              {sessionsData.idle_count}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--md-sys-color-outline)', fontWeight: 600, marginTop: 2 }}>
              {t('adminPanel.sessions.idleSessions', 'En espera (5 - 30 min)')}
            </div>
          </div>
        </div>

        {/* KPI Total */}
        <div className="glass-panel" style={{
          padding: '16px 20px',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          background: 'var(--md-sys-color-surface-container-low, rgba(255, 255, 255, 0.02))',
          border: '1px solid var(--md-sys-color-outline-variant, rgba(255, 255, 255, 0.1))'
        }}>
          <div style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--md-sys-color-primary)',
            flexShrink: 0
          }}>
            <Users size={22} />
          </div>
          <div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--md-sys-color-on-surface)', lineHeight: 1.1 }}>
              {sessionsData.total_count}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--md-sys-color-outline)', fontWeight: 600, marginTop: 2 }}>
              {t('adminPanel.sessions.totalSessions', 'Total sesiones activas')}
            </div>
          </div>
        </div>
      </div>

      {/* Control Bar: Search, Auto-Refresh & Manual Refresh */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12
      }}>
        {/* Search */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: 'var(--md-sys-color-surface-container, rgba(255,255,255,0.04))',
          border: '1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.12))',
          borderRadius: 12,
          padding: '6px 12px',
          width: '100%',
          maxWidth: 320
        }}>
          <Search size={16} style={{ color: 'var(--md-sys-color-outline)' }} />
          <input
            type="text"
            placeholder={t('adminPanel.sessions.searchPlaceholder', 'Buscar por usuario, correo, IP...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--md-sys-color-on-surface)',
              outline: 'none',
              width: '100%',
              fontSize: '0.88rem'
            }}
          />
        </div>

        {/* Refresh Options */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Auto Refresh dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', color: 'var(--md-sys-color-outline)' }}>
            <span>{t('adminPanel.sessions.autoRefresh', 'Auto-refresco:')}</span>
            <select
              value={autoRefreshInterval}
              onChange={(e) => setAutoRefreshInterval(Number(e.target.value))}
              style={{
                background: 'var(--md-sys-color-surface-container, rgba(255,255,255,0.06))',
                color: 'var(--md-sys-color-on-surface)',
                border: '1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.12))',
                borderRadius: 8,
                padding: '4px 8px',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              <option value={15}>{t('adminPanel.sessions.every15s', '15 seg')}</option>
              <option value={30}>{t('adminPanel.sessions.every30s', '30 seg')}</option>
              <option value={60}>{t('adminPanel.sessions.every60s', '1 min')}</option>
              <option value={0}>{t('adminPanel.sessions.paused', 'Pausado')}</option>
            </select>
          </div>

          {/* Manual Refresh Button */}
          <button
            type="button"
            onClick={() => fetchSessions(true)}
            disabled={refreshing || loading}
            className="m3-btn m3-btn-tonal"
            style={{
              padding: '6px 14px',
              borderRadius: 10,
              fontSize: '0.85rem',
              fontWeight: 600
            }}
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            <span>{t('common.refresh', 'Actualizar')}</span>
          </button>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="m3-table-wrapper" style={{ borderRadius: 16, overflow: 'hidden' }}>
        <table className="m3-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '12px 16px' }}>{t('adminPanel.usersAdmin.user', 'Usuario')}</th>
              <th style={{ textAlign: 'left', padding: '12px 16px' }}>{t('adminPanel.sessions.status', 'Estado')}</th>
              <th style={{ textAlign: 'left', padding: '12px 16px' }}>{t('ambitos.ambitosAdmin', 'Ámbito')}</th>
              <th style={{ textAlign: 'left', padding: '12px 16px' }}>{t('adminPanel.sessions.device', 'Dispositivo / IP')}</th>
              <th style={{ textAlign: 'left', padding: '12px 16px' }}>{t('adminPanel.sessions.location', 'Ubicación')}</th>
              <th style={{ textAlign: 'left', padding: '12px 16px' }}>{t('adminPanel.sessions.lastActivity', 'Última Actividad')}</th>
              <th style={{ textAlign: 'center', padding: '12px 16px', width: 80 }}>{t('common.actions', 'Acciones')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 36, color: 'var(--md-sys-color-outline)' }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                  <div>{t('adminPanel.sessions.loading', 'Cargando sesiones conectadas...')}</div>
                </td>
              </tr>
            ) : filteredSessions.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--md-sys-color-outline)' }}>
                  <Users size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
                  <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                    {searchTerm 
                      ? t('adminPanel.sessions.noMatch', 'No se encontraron sesiones que coincidan con la búsqueda.')
                      : t('adminPanel.sessions.empty', 'No hay usuarios conectados en este momento.')}
                  </div>
                </td>
              </tr>
            ) : (
              filteredSessions.map((sess) => {
                const isOnline = sess.estado === 'active';
                const profileStyle = getProfileBadgeStyle(sess.perfil);

                return (
                  <tr key={sess.id_sesion} style={{ borderBottom: '1px solid var(--md-sys-color-outline-variant, rgba(255,255,255,0.06))' }}>
                    {/* User */}
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, var(--md-sys-color-primary, #6366f1), #8b5cf6)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          flexShrink: 0
                        }}>
                          {(sess.nombre_completo || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--md-sys-color-on-surface)', fontSize: '0.92rem' }}>
                            {sess.nombre_completo}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--md-sys-color-outline)' }}>
                            {sess.correo}
                          </div>
                        </div>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 8,
                          marginLeft: 4,
                          ...profileStyle
                        }}>
                          {sess.perfil}
                        </span>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: isOnline ? '#10b981' : '#f59e0b',
                          boxShadow: isOnline ? '0 0 8px #10b981' : 'none'
                        }} />
                        <span style={{
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          color: isOnline ? '#10b981' : '#f59e0b'
                        }}>
                          {isOnline 
                            ? t('adminPanel.sessions.online', 'Activo')
                            : t('adminPanel.sessions.idle', 'Inactivo ({{min}}m)', { min: sess.minutos_inactivo })}
                        </span>
                      </div>
                    </td>

                    {/* Ambito */}
                    <td style={{ padding: '12px 16px' }}>
                      {sess.ambito ? (
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          background: 'rgba(255,255,255,0.05)',
                          padding: '3px 8px',
                          borderRadius: 8,
                          fontSize: '0.82rem',
                          color: 'var(--md-sys-color-on-surface)'
                        }}>
                          <Building2 size={13} style={{ color: 'var(--md-sys-color-primary)' }} />
                          <span>{sess.ambito.nombre}</span>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.82rem', color: 'var(--md-sys-color-outline)' }}>--</span>
                      )}
                    </td>

                    {/* Device & IP */}
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', fontWeight: 500 }}>
                          {getDeviceIcon(sess.dispositivo)}
                          <span>{sess.dispositivo || 'Navegador web'}</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--md-sys-color-outline)', fontFamily: 'monospace' }}>
                          IP: {sess.ip_address || '127.0.0.1'}
                        </div>
                      </div>
                    </td>

                    {/* Location */}
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        fontSize: '0.82rem',
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        fontWeight: 500,
                        color: 'var(--md-sys-color-on-surface)'
                      }}>
                        {formatLocation(sess.ultima_ruta)}
                      </span>
                    </td>

                    {/* Last Activity */}
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--md-sys-color-on-surface)' }}>
                          {formatRelativeTime(sess.minutos_inactivo)}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--md-sys-color-outline)' }}>
                          {formatTimeOnly(sess.ultimo_acceso)} (Inicio: {formatTimeOnly(sess.primera_conexion)})
                        </div>
                      </div>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleCloseSession(sess.id_sesion, sess.nombre_completo)}
                        disabled={closingId === sess.id_sesion}
                        title={t('adminPanel.sessions.disconnect', 'Cerrar sesión forzosamente')}
                        className="m3-icon-btn"
                        style={{
                          background: 'rgba(239, 68, 68, 0.1)',
                          color: '#ef4444',
                          border: '1px solid rgba(239, 68, 68, 0.25)',
                          borderRadius: 8,
                          padding: 6,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        {closingId === sess.id_sesion ? (
                          <RefreshCw size={15} className="animate-spin" />
                        ) : (
                          <LogOut size={15} />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
