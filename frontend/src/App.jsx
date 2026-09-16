import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { BrowserRouter, Routes, Route, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MetadataProvider } from './context/MetadataContext';
import { getMsalInstance } from './config/msal';
// Lazy-loaded pages — solo se descargan al navegar a cada ruta
const Projects           = React.lazy(() => import('./pages/Projects'));
const ProjectDetail      = React.lazy(() => import('./pages/ProjectDetail'));
const Timeline           = React.lazy(() => import('./pages/Timeline'));
const Vendor360          = React.lazy(() => import('./pages/Vendor360'));
const VendorDirectory    = React.lazy(() => import('./pages/VendorDirectory'));
const AdminPanel         = React.lazy(() => import('./pages/AdminPanel'));
const DashboardProyectos = React.lazy(() => import('./pages/DashboardProyectos'));
const DashboardPortfolio = React.lazy(() => import('./pages/DashboardPortfolio'));
const PortfolioReport    = React.lazy(() => import('./pages/PortfolioReport'));
const GeneralLessonsPage = React.lazy(() => import('./pages/GeneralLessonsPage'));
import MaintenanceScreen from './components/MaintenanceScreen';
import AdminMaintenanceBanner from './components/AdminMaintenanceBanner';
import CommandPaletteModal from './components/modals/CommandPaletteModal';
import UserMenuDropdown from './components/UserMenuDropdown';
import ErrorBoundary from './components/ErrorBoundary';
import SessionExpiredModal from './components/SessionExpiredModal';
import AmbitoSelectionModal from './components/modals/AmbitoSelectionModal';
import PendingAssistantDrawer from './components/assistant/PendingAssistantDrawer';
import EmailReportModal from './components/modals/EmailReportModal';
import TaskModal from './components/modals/TaskModal';
import UserManualModal from './components/modals/UserManualModal';
import FeedbackModal from './components/modals/FeedbackModal';
import { API_URL } from './config/api';
import { validatePassword } from './utils/passwordValidation';
import { useTranslation } from 'react-i18next';
import {
  Briefcase, BookOpen, Sun, Moon, Activity, Calendar, Building,
  Settings, LogOut, RefreshCw, User, Lock, Mail, Building2, Key, Info, PieChart, Search, Globe,
  ChevronLeft, ChevronRight, Bell, HelpCircle, MessageSquarePlus
} from 'lucide-react';
import pkg from '../package.json';

function ChangePasswordModal({ isOpen, onClose }) {
  const { getAuthHeaders } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const pwdErrors = validatePassword(newPassword);
  const passwordsMatch = newPassword === confirmPassword;
  
  const isSubmitDisabled = !currentPassword || !newPassword || !confirmPassword || pwdErrors.length > 0 || !passwordsMatch || loading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/users/me/change-password`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al cambiar la contraseña');
      
      setSuccess('Contraseña actualizada correctamente.');
      setTimeout(() => {
        onClose();
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setSuccess('');
      }, 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 99999 }}>
      <div className="modal-content glass-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 450, padding: 32 }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 20 }}>Cambiar Contraseña</h2>
        
        {error && <div style={{ backgroundColor: 'rgba(255,69,58,0.1)', color: 'var(--color-rag-red)', padding: 12, borderRadius: 12, marginBottom: 16, fontSize: '0.85rem' }}>{error}</div>}
        {success && <div style={{ backgroundColor: 'rgba(52,199,89,0.1)', color: 'var(--color-rag-green)', padding: 12, borderRadius: 12, marginBottom: 16, fontSize: '0.85rem' }}>{success}</div>}
        
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Contraseña Actual *</label>
            <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required className="m3-input" />
          </div>
          
          <div className="form-group">
            <label className="form-label">Nueva Contraseña *</label>
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="m3-input" style={{ borderColor: newPassword && pwdErrors.length > 0 ? 'var(--color-rag-red)' : '' }} />
            {newPassword && pwdErrors.length > 0 && (
              <ul style={{ color: 'var(--color-rag-red)', fontSize: '0.75rem', marginTop: 4, paddingLeft: 16 }}>
                {pwdErrors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            )}
          </div>
          
          <div className="form-group">
            <label className="form-label">Confirmar Nueva Contraseña *</label>
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className="m3-input" style={{ borderColor: confirmPassword && !passwordsMatch ? 'var(--color-rag-red)' : '' }} />
            {confirmPassword && !passwordsMatch && (
              <span style={{ color: 'var(--color-rag-red)', fontSize: '0.75rem', marginTop: 4, display: 'block' }}>Las contraseñas no coinciden.</span>
            )}
          </div>
          
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <button type="button" className="m3-btn m3-btn-outline" onClick={onClose} style={{ flexGrow: 1 }}>Cancelar</button>
            <button type="submit" className="m3-btn m3-btn-primary" disabled={isSubmitDisabled} style={{ flexGrow: 1 }}>{loading ? 'Guardando...' : 'Actualizar'}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function LoginScreen() {
  const { t } = useTranslation();
  const { login, loginAzure, theme, toggleTheme, language, changeLanguage } = useAuth();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(() => {
    // Si la URL viene de la redirección de Microsoft (code= o error=), iniciar con loading=true para evitar parpadeos
    const url = window.location.search + window.location.hash;
    return url.includes('code=') || url.includes('error=');
  });
  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    login(correo, password)
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    // Procesar retorno de autenticación de Microsoft Entra ID al cargar la página
    const checkAzureSession = async () => {
      if (import.meta.env.VITE_AZURE_MOCK === 'true') return;
      if (localStorage.getItem('pm_token')) return; // Ya está autenticado en PMO
      if (localStorage.getItem('pmo_logged_out') === 'true') return; // Usuario cerró sesión explícitamente

      const urlParams = window.location.search + window.location.hash;
      const hasCode = urlParams.includes('code=') || urlParams.includes('error=');

      try {
        const msalInstance = await getMsalInstance();
        if (!msalInstance) return;

        const accounts = msalInstance.getAllAccounts();
        if (hasCode || (accounts && accounts.length > 0)) {
          setLoading(true); // Activar spinner inmediatamente para evitar parpadeo de la pantalla de login
        }

        // 1. Verificar si hay respuesta de redirección pendiente
        let response = await msalInstance.handleRedirectPromise().catch(() => null);

        // 2. Si MSAL ya procesó el token en la redirección, buscar cuenta en la caché local
        if (!response && accounts && accounts.length > 0) {
          response = await msalInstance.acquireTokenSilent({
            scopes: ['user.read'],
            account: accounts[0]
          }).catch(() => null);
        }

        // 3. Con el token de Microsoft, autenticar en el backend de PMO
        if (response && response.idToken) {
          console.log('[App] Token de Microsoft listo. Autenticando usuario:', response.account?.username);
          await loginAzure(response.idToken);
        }
      } catch (err) {
        console.error('[App] Error al verificar sesión de Azure AD:', err);
      } finally {
        setLoading(false);
      }
    };
    checkAzureSession();
  }, []);

  const handleAzureLogin = async () => {
    setError('');
    setLoading(true);
    // Limpiar cualquier bloqueo de interacción pendiente previo y el flag de logout explícito
    try {
      localStorage.removeItem('pmo_logged_out');
      localStorage.removeItem('msal.interaction.status');
      sessionStorage.removeItem('msal.interaction.status');
    } catch (_) {}

    if (import.meta.env.VITE_AZURE_MOCK === 'true') {
      loginAzure('mock-token-rmoreno')
        .catch(err => {
          setError(err.message);
          setLoading(false);
        });
    } else {
      try {
        const msalInstance = await getMsalInstance();
        if (!msalInstance) {
          setError('La autenticación con Azure AD requiere una conexión segura (HTTPS).');
          setLoading(false);
          return;
        }
        console.log('[App] Redirigiendo a Microsoft Entra ID...');
        await msalInstance.loginRedirect({ scopes: ['user.read'] });
      } catch (err) {
        console.error('[App] Fallo la redireccion a Azure AD:', err);
        const msg = err?.message || err?.errorMessage || JSON.stringify(err) || 'Error al redirigir a Azure AD.';
        setError(msg);
        setLoading(false);
      }
    }
  };

  return (
    <div className="login-container" style={{
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      backgroundColor: 'var(--md-sys-color-background)',
      color: 'var(--md-sys-color-on-background)',
      padding: '20px',
      fontFamily: "'Outfit', sans-serif",
      transition: 'background-color 0.3s ease, color 0.3s ease'
    }}>
      {/* Top Header Bar Banner */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '42px',
        display: 'flex',
        alignItems: 'center',
        zIndex: 10
      }}>
        <div style={{
          backgroundColor: '#FFB800',
          color: '#ffffff',
          fontWeight: 700,
          fontSize: '0.85rem',
          padding: '0 24px',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          borderRight: '1px solid rgba(255, 255, 255, 0.4)'
        }}>
          PMO Control Tower
        </div>
        <div style={{
          backgroundColor: '#1A5B36',
          flexGrow: 1,
          height: '100%'
        }}></div>
      </div>

      <div style={{
        maxWidth: '440px',
        width: '100%',
        padding: '36px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        borderRadius: '16px',
        backgroundColor: 'var(--md-sys-color-surface)',
        border: '1px solid var(--md-sys-color-outline-variant)',
        boxShadow: theme === 'dark' ? '0 10px 30px rgba(0, 0, 0, 0.4)' : '0 10px 30px rgba(0, 0, 0, 0.05)',
        textAlign: 'center',
        marginTop: '42px',
        transition: 'background-color 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease'
      }}>
        {/* Dacsa Group Official Logo */}
        <div style={{ margin: '0 auto', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <img
            src="/Dacsa-group-Logo-1-1.svg"
            alt="Dacsa Group"
            style={{
              height: '56px',
              width: 'auto',
              maxWidth: '220px',
              objectFit: 'contain',
              padding: theme === 'dark' ? '6px 14px' : '0',
              borderRadius: '8px',
              backgroundColor: theme === 'dark' ? 'rgba(255, 255, 255, 0.92)' : 'transparent',
              boxShadow: theme === 'dark' ? '0 2px 8px rgba(0, 0, 0, 0.2)' : 'none',
              transition: 'background-color 0.3s ease, padding 0.3s ease, box-shadow 0.3s ease'
            }}
          />
        </div>

        <div>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--md-sys-color-on-surface)', margin: '4px 0 2px 0' }}>Dacsa Group – PMO Control Tower</h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)', margin: 0 }}>{t('loginScreen.subtitle')}</p>
        </div>

        {error && (
          <div style={{
            backgroundColor: 'rgba(255, 69, 58, 0.1)',
            color: '#ff3b30',
            padding: '10px 14px',
            borderRadius: '8px',
            fontSize: '0.8rem',
            fontWeight: 500,
            border: '1px solid rgba(255, 69, 58, 0.2)'
          }}>{error}</div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', textAlign: 'left' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--md-sys-color-on-surface)' }}>
              <Mail size={12} /> {t('loginScreen.emailLabel')}
            </label>
            <input
              type="email"
              required
              className="m3-input"
              style={{
                padding: '10px 14px',
                fontSize: '0.9rem',
                color: 'var(--md-sys-color-on-surface)',
                backgroundColor: 'var(--md-sys-color-surface-container-high)',
                border: '1px solid var(--md-sys-color-outline-variant)',
                borderRadius: '8px'
              }}
              placeholder={t('loginScreen.emailPlaceholder')}
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--md-sys-color-on-surface)' }}>
              <Lock size={12} /> {t('loginScreen.passwordLabel')}
            </label>
            <input
              type="password"
              required
              className="m3-input"
              style={{
                padding: '10px 14px',
                fontSize: '0.9rem',
                color: 'var(--md-sys-color-on-surface)',
                backgroundColor: 'var(--md-sys-color-surface-container-high)',
                border: '1px solid var(--md-sys-color-outline-variant)',
                borderRadius: '8px'
              }}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" disabled={loading} className="m3-btn" style={{ marginTop: '8px', height: '42px', backgroundColor: '#1A5B36', color: '#ffffff', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 600, width: '100%', cursor: loading ? 'not-allowed' : 'pointer' }}>
            {loading ? t('loginScreen.submitting') : t('loginScreen.submit')}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, borderTop: '1px solid var(--md-sys-color-outline-variant)', paddingTop: '16px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--md-sys-color-outline)' }}>{t('loginScreen.signInWith')}</span>
          <div 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              gap: 8, 
              cursor: 'pointer', 
              color: '#0078d4', 
              fontWeight: 600, 
              fontSize: '0.85rem' 
            }} 
            onClick={handleAzureLogin}
          >
            <svg width="14" height="14" viewBox="0 0 16 16">
              <rect x="0" y="0" width="7" height="7" fill="#f25022" />
              <rect x="9" y="0" width="7" height="7" fill="#7fba00" />
              <rect x="0" y="9" width="7" height="7" fill="#00a4ef" />
              <rect x="9" y="9" width="7" height="7" fill="#ffb900" />
            </svg>
            <span style={{ textDecoration: 'underline' }}>Azure AD</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: '8px', flexWrap: 'wrap' }}>
          {/* Segmented language selector */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            borderRadius: '8px',
            padding: '2px',
            backgroundColor: 'var(--md-sys-color-surface-container-high)',
            border: '1px solid var(--md-sys-color-outline-variant)',
            gap: 2
          }}>
            <span style={{ padding: '0 6px', color: 'var(--md-sys-color-outline)', display: 'flex', alignItems: 'center' }}>
              <Globe size={13} />
            </span>
            {['es', 'en', 'pt'].map((langCode) => {
              const isSelected = (language || 'es').toLowerCase().startsWith(langCode);
              return (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => changeLanguage(langCode)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    fontWeight: isSelected ? 700 : 500,
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    backgroundColor: isSelected ? '#1A5B36' : 'transparent',
                    color: isSelected ? '#ffffff' : 'var(--md-sys-color-outline)'
                  }}
                  title={langCode === 'es' ? 'Español' : langCode === 'en' ? 'English' : 'Português'}
                >
                  {langCode.toUpperCase()}
                </button>
              );
            })}
          </div>

          {/* Theme toggle button */}
          <button 
            type="button"
            onClick={toggleTheme} 
            style={{ 
              borderRadius: '8px', 
              fontSize: '0.75rem', 
              fontWeight: 600,
              padding: '6px 12px', 
              backgroundColor: 'var(--md-sys-color-surface-container-high)', 
              color: 'var(--md-sys-color-on-surface)',
              border: '1px solid var(--md-sys-color-outline-variant)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            title={t('loginScreen.theme')}
          >
            {theme === 'dark' ? <Moon size={14} style={{ color: '#6dd4a0' }} /> : <Sun size={14} style={{ color: '#FFB800' }} />}
            <span>{t(`loginScreen.themeOptions.${theme}`, theme === 'dark' ? 'Oscuro' : 'Dacsa')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function ChangelogModal({ isOpen, onClose }) {
  const { t } = useTranslation();
  const { getAuthHeaders } = useAuth();
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch(`${import.meta.env.VITE_API_URL}/changelog`, { headers: getAuthHeaders() })
        .then(r => r.json())
        .then(data => {
          setContent(data.content);
          setLoading(false);
        })
        .catch(() => {
          setContent('Error cargando el changelog.');
          setLoading(false);
        });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 800 }}>
        <div className="modal-header">
          <h3 className="modal-title">{t('user.releaseNotes')}</h3>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div style={{ padding: '0 8px', overflowY: 'auto', maxHeight: '60vh', whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--md-sys-color-on-surface)' }}>
          {loading ? t('common.loading') : content}
        </div>
      </div>
    </div>,
    document.body
  );
}

function NavigationRail() {
  const { currentPm, logout, theme, toggleTheme, isGlobalWorking, language, changeLanguage, getAuthHeaders } = useAuth();
  const { t } = useTranslation();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackSummary, setFeedbackSummary] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem('pmo_nav_collapsed') === 'true');
  const navigate = useNavigate();
  const location = useLocation();

  const fetchFeedbackSummary = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/feedbacks/summary`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setFeedbackSummary(data);
      }
    } catch (e) {
      // Ignorar en silencio
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    if (currentPm) {
      fetchFeedbackSummary();
    }
  }, [currentPm, fetchFeedbackSummary]);

  const toggleCollapse = () => {
    const nextState = !isCollapsed;
    setIsCollapsed(nextState);
    localStorage.setItem('pmo_nav_collapsed', String(nextState));
  };

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <div className={`nav-rail ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="brand-section">
        <div className="brand-logo-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="brand-icon" style={{ fontSize: '1rem', position: 'relative' }} title="PMO Control Tower">
            CT
            {isGlobalWorking && (
              <span style={{
                position: 'absolute',
                bottom: -2,
                right: -2,
                width: 10,
                height: 10,
                backgroundColor: 'var(--color-rag-green)',
                borderRadius: '50%',
                boxShadow: '0 0 8px var(--color-rag-green)'
              }} title="Procesando datos..." />
            )}
          </div>
          {!isCollapsed && <span className="brand-title">Control Tower</span>}
        </div>

        <button
          onClick={toggleCollapse}
          className="nav-collapse-btn"
          title={isCollapsed ? "Expandir menú" : "Colapsar menú"}
        >
          {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <div className="nav-links">
        {/* Section 1: Gestión Operativa (Visible para todos los perfiles) */}
        <a
          className={`nav-link ${isActive('/proyectos') || location.pathname === '/' ? 'active' : ''}`}
          onClick={() => navigate('/proyectos')}
          title={isCollapsed ? t('nav.projects') : undefined}
        >
          <Briefcase className="nav-link-icon" />
          {!isCollapsed && <span>{t('nav.projects')}</span>}
        </a>

        <a
          className={`nav-link ${isActive('/proveedores') || isActive('/proveedor/') ? 'active' : ''}`}
          onClick={() => navigate('/proveedores')}
          title={isCollapsed ? t('nav.vendors') : undefined}
        >
          <Building className="nav-link-icon" />
          {!isCollapsed && <span>{t('nav.vendors')}</span>}
        </a>

        <a
          className={`nav-link ${isActive('/lecciones') ? 'active' : ''}`}
          onClick={() => navigate('/lecciones')}
          title={isCollapsed ? t('nav.lessonsLearned') : undefined}
        >
          <BookOpen className="nav-link-icon" />
          {!isCollapsed && <span>{t('nav.lessonsLearned')}</span>}
        </a>

        {/* Section 2: Dirección y Supervisión (DIRECTOR_GENERAL, DIRECTOR y ADMINISTRADOR) */}
        {currentPm && ['ADMINISTRADOR', 'DIRECTOR_GENERAL', 'DIRECTOR'].includes(currentPm.perfil) && (
          <>
            <hr />
            <a
              className={`nav-link ${(isActive('/dashboard') || isActive('/dashboard-proyectos')) && !isActive('/dashboard-portfolio') ? 'active' : ''}`}
              onClick={() => navigate('/dashboard')}
              title={isCollapsed ? t('nav.dashboardProjects') : undefined}
            >
              <Activity className="nav-link-icon" />
              {!isCollapsed && <span>{t('nav.dashboardProjects')}</span>}
            </a>

            <a
              className={`nav-link ${isActive('/dashboard-portfolio') || isActive('/governance') ? 'active' : ''}`}
              onClick={() => navigate('/dashboard-portfolio')}
              title={isCollapsed ? t('nav.dashboardPortfolio') : undefined}
            >
              <PieChart className="nav-link-icon" />
              {!isCollapsed && <span>{t('nav.dashboardPortfolio')}</span>}
            </a>

            <a
              className={`nav-link ${isActive('/portfolios/report') ? 'active' : ''}`}
              onClick={() => navigate('/portfolios/report')}
              title={isCollapsed ? "PIPs" : undefined}
            >
              <Briefcase className="nav-link-icon" />
              {!isCollapsed && <span>PIPs</span>}
            </a>

            <a
              className={`nav-link ${isActive('/timeline') ? 'active' : ''}`}
              onClick={() => navigate('/timeline')}
              title={isCollapsed ? "Timeline" : undefined}
            >
              <Calendar className="nav-link-icon" />
              {!isCollapsed && <span>Timeline</span>}
            </a>
          </>
        )}

        {/* Section 3: Administración (Solo ADMINISTRADOR) */}
        {currentPm && currentPm.perfil === 'ADMINISTRADOR' && (
          <>
            <hr />
            <a
              className={`nav-link ${isActive('/admin') ? 'active' : ''}`}
              onClick={() => navigate('/admin')}
              title={isCollapsed ? t('nav.admin') : undefined}
            >
              <Settings className="nav-link-icon" />
              {!isCollapsed && <span>{t('nav.admin')}</span>}
            </a>
          </>
        )}
      </div>

      {/* User profile sub-menu dropdown */}
      <div className="user-switcher-panel" style={{ marginTop: 'auto', padding: isCollapsed ? '12px 4px' : '16px 12px' }}>
        <UserMenuDropdown
          currentPm={currentPm}
          logout={logout}
          theme={theme}
          toggleTheme={toggleTheme}
          language={language}
          changeLanguage={changeLanguage}
          onChangePasswordClick={() => setIsChangePasswordOpen(true)}
          isCollapsed={isCollapsed}
        />

        <ChangePasswordModal isOpen={isChangePasswordOpen} onClose={() => setIsChangePasswordOpen(false)} />

        {/* Version / Changelog */}
        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <button
            onClick={() => setIsChangelogOpen(true)}
            style={{
              background: 'none', border: 'none', color: 'var(--md-sys-color-outline)',
              fontSize: '0.75rem', cursor: 'pointer', textDecoration: isCollapsed ? 'none' : 'underline',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, width: '100%'
            }}
            title="Ver Novedades y Versión"
          >
            <Info size={isCollapsed ? 18 : 12} />
            {!isCollapsed && <span>v{pkg.version} — {t('user.releaseNotes')}</span>}
          </button>
        </div>

        <ChangelogModal isOpen={isChangelogOpen} onClose={() => setIsChangelogOpen(false)} />

        {/* User Manual / Ayuda (?) */}
        <div style={{ marginTop: 6, textAlign: 'center' }}>
          <button
            onClick={() => setIsManualOpen(true)}
            style={{
              background: 'none', border: 'none', color: 'var(--md-sys-color-outline)',
              fontSize: '0.75rem', cursor: 'pointer', textDecoration: isCollapsed ? 'none' : 'underline',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, width: '100%'
            }}
            title={t('user.userManual', 'Manual de Usuario / Ayuda')}
          >
            <HelpCircle size={isCollapsed ? 18 : 12} />
            {!isCollapsed && <span>{t('user.userManual', 'Manual de Usuario')}</span>}
          </button>
        </div>

        <UserManualModal isOpen={isManualOpen} onClose={() => setIsManualOpen(false)} />

        {/* Feedback / Incidencias y Mejoras */}
        <div style={{ marginTop: 6, textAlign: 'center' }}>
          <button
            onClick={() => setIsFeedbackOpen(true)}
            style={{
              background: 'none', border: 'none', color: 'var(--md-sys-color-outline)',
              fontSize: '0.75rem', cursor: 'pointer', textDecoration: isCollapsed ? 'none' : 'underline',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, width: '100%'
            }}
            title={t('feedback.menuButton', 'Incidencias y Mejoras')}
          >
            <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <MessageSquarePlus size={isCollapsed ? 18 : 12} />
              {feedbackSummary?.openCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -4,
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    backgroundColor: '#d32f2f'
                  }}
                  title={t('feedback.badgeTooltip', { count: feedbackSummary.openCount })}
                />
              )}
            </div>
            {!isCollapsed && <span>{t('feedback.menuButton', 'Incidencias y Mejoras')}</span>}
          </button>
        </div>

        <FeedbackModal
          isOpen={isFeedbackOpen}
          onClose={() => setIsFeedbackOpen(false)}
          onFeedbackCreated={fetchFeedbackSummary}
        />
      </div>
    </div>
  );
}



function ProjectDetailWrapper({ onBack }) {
  const { id } = useParams();
  const navigate = useNavigate();
  return <ProjectDetail projectId={id} onBack={onBack} onViewVendor={(vid) => navigate('/proveedor/' + vid)} />;
}

function Vendor360Wrapper({ onBack }) {
  const { id } = useParams();
  const navigate = useNavigate();
  return <Vendor360 vendorId={id} onBack={onBack} onViewProject={(pid) => navigate('/proyecto/' + pid)} />;
}

function MainAppContent() {
  const { t } = useTranslation();
  const { currentPm, isMaintenanceActive, getAuthHeaders } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const [isAssistantOpen, setIsAssistantOpen] = useState(() => {
    return localStorage.getItem('pendingAssistant_isOpen') === 'true';
  });
  const [assistantDaysFilter, setAssistantDaysFilter] = useState(() => {
    const saved = localStorage.getItem('pendingAssistant_daysFilter');
    return saved ? parseInt(saved, 10) : 7;
  });
  const [totalPendingCount, setTotalPendingCount] = useState(0);
  const [reportModalState, setReportModalState] = useState({ isOpen: false, project: null, plan: null });
  const [taskModalState, setTaskModalState] = useState({ isOpen: false, task: null, projectId: null });
  const [assistantRefreshTrigger, setAssistantRefreshTrigger] = useState(0);

  useEffect(() => {
    localStorage.setItem('pendingAssistant_isOpen', isAssistantOpen);
  }, [isAssistantOpen]);

  useEffect(() => {
    localStorage.setItem('pendingAssistant_daysFilter', assistantDaysFilter);
  }, [assistantDaysFilter]);

  const fetchBadgeCount = async () => {
    const savedToken = localStorage.getItem('pm_token');
    if (!currentPm || !savedToken) return;
    try {
      const res = await fetch(`${API_URL}/assistant/pending?days=${assistantDaysFilter}`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        setTotalPendingCount(json.totalPendingCount || 0);
      }
    } catch (err) {
      console.error('Error fetching badge count:', err);
    }
  };

  useEffect(() => {
    if (currentPm) {
      fetchBadgeCount();
    }
  }, [currentPm, assistantDaysFilter]);

  const handleOpenReportModal = (proj, plan) => {
    setReportModalState({
      isOpen: true,
      project: { id_proyecto: proj.id_proyecto, nombre_proyecto: proj.nombre_proyecto },
      plan
    });
  };

  const handleEditTask = (task, proj) => {
    setTaskModalState({
      isOpen: true,
      task,
      projectId: task.id_proyecto || proj?.id_proyecto
    });
  };

  const handleTaskSaved = () => {
    setAssistantRefreshTrigger(prev => prev + 1);
    fetchBadgeCount();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleViewProject = (id) => navigate('/proyecto/' + id);
  const handleViewVendor = (id) => navigate('/proveedor/' + id);
  const handleBack = () => navigate(-1);

  const getPageTitle = () => {
    if (location.pathname.startsWith('/proyectos') || location.pathname === '/') return t('pageTitles.projects');
    if (location.pathname.startsWith('/dashboard-portfolio') || location.pathname.startsWith('/governance')) return t('pageTitles.dashboardPortfolio');
    if (location.pathname.startsWith('/dashboard-proyectos') || location.pathname.startsWith('/dashboard')) return t('pageTitles.dashboardProjects');
    if (location.pathname.startsWith('/timeline')) return t('pageTitles.timeline');
    if (location.pathname.startsWith('/portfolios/report')) return t('pageTitles.portfolioReport');
    if (location.pathname === '/proveedores') return t('pageTitles.vendors');
    if (location.pathname.startsWith('/proyecto/')) return t('pageTitles.projectDetail');
    if (location.pathname.startsWith('/proveedor/')) return t('pageTitles.vendor360');
    if (location.pathname.startsWith('/lecciones')) return t('pageTitles.lessonsLearned');
    if (location.pathname.startsWith('/admin')) return t('pageTitles.admin');
    return t('pageTitles.dashboard');
  };

  const isDirectorOrAdmin = currentPm && ['ADMINISTRADOR', 'DIRECTOR_GENERAL', 'DIRECTOR'].includes(currentPm.perfil);
  const isAdmin = currentPm && currentPm.perfil === 'ADMINISTRADOR';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {isMaintenanceActive && currentPm?.perfil === 'ADMINISTRADOR' && <AdminMaintenanceBanner />}
      <CommandPaletteModal isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} />
      <div className="app-container" style={{ flex: 1, minHeight: 0 }}>
        <NavigationRail />

        <div className="main-viewport">
          {/* Fixed Top Bar */}
          <div className="top-bar">
            <h1 className="page-title">{getPageTitle()}</h1>

            <div className="top-bar-actions" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                className="m3-btn m3-btn-tonal"
                onClick={() => setIsCommandPaletteOpen(true)}
                title={t('header.commandPaletteTooltip')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 14px',
                  borderRadius: 20,
                  fontSize: '0.82rem',
                  backgroundColor: 'var(--md-sys-color-surface-container-high)',
                  border: '1px solid var(--md-sys-color-outline-variant)',
                  cursor: 'pointer'
                }}
              >
                <Search size={14} style={{ color: 'var(--md-sys-color-primary)' }} />
                <span>{t('pageTitles.search')}</span>
                <kbd style={{
                  fontSize: '0.68rem',
                  padding: '2px 6px',
                  borderRadius: 4,
                  backgroundColor: 'var(--md-sys-color-surface-container-highest)',
                  color: 'var(--md-sys-color-on-surface-variant)',
                  fontWeight: 600
                }}>Ctrl K</kbd>
              </button>

              {/* Assistant Toggle Button */}
              <button
                id="btn-pending-assistant-trigger"
                onClick={() => setIsAssistantOpen(prev => !prev)}
                title={t('assistant.tooltip', 'Tareas y comunicaciones pendientes')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 20,
                  fontSize: '0.82rem',
                  backgroundColor: isAssistantOpen
                    ? 'var(--md-sys-color-primary-container)'
                    : 'var(--md-sys-color-surface-container-high)',
                  border: isAssistantOpen
                    ? '1px solid var(--md-sys-color-primary)'
                    : '1px solid var(--md-sys-color-outline-variant)',
                  color: isAssistantOpen
                    ? 'var(--md-sys-color-on-primary-container)'
                    : 'var(--md-sys-color-on-surface)',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <Bell size={14} style={{ color: isAssistantOpen ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-primary)' }} />
                <span>{t('assistant.title', 'Pendientes')}</span>
                {totalPendingCount > 0 && (
                  <span style={{
                    background: 'var(--md-sys-color-error)',
                    color: '#fff',
                    borderRadius: '50%',
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    minWidth: 18,
                    height: 18,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px'
                  }}>
                    {totalPendingCount > 99 ? '99+' : totalPendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Dynamic content rendering */}
          <div className="content-wrapper">
            <React.Suspense fallback={
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 12, color: 'var(--md-sys-color-outline)' }}>
                <RefreshCw className="animate-spin" size={20} style={{ color: 'var(--md-sys-color-primary)' }} />
                <span style={{ fontSize: '0.9rem' }}>Cargando módulo...</span>
              </div>
            }>
              <Routes>
                <Route path="/" element={<Navigate to="/proyectos" replace />} />

                <Route path="/proyectos" element={
                  <Projects onViewProject={handleViewProject} onViewVendor={handleViewVendor} />
                } />

                {/* Rutas exclusivas de Dirección / Administración */}
                <Route path="/governance" element={
                  isDirectorOrAdmin ? <DashboardPortfolio onViewProject={handleViewProject} onViewVendor={handleViewVendor} /> : <Navigate to="/proyectos" replace />
                } />

                <Route path="/dashboard-portfolio" element={
                  isDirectorOrAdmin ? <DashboardPortfolio onViewProject={handleViewProject} onViewVendor={handleViewVendor} /> : <Navigate to="/proyectos" replace />
                } />

                <Route path="/dashboard-proyectos" element={
                  isDirectorOrAdmin ? <DashboardProyectos onViewProject={handleViewProject} onViewVendor={handleViewVendor} /> : <Navigate to="/proyectos" replace />
                } />

                <Route path="/dashboard" element={
                  isDirectorOrAdmin ? <DashboardProyectos onViewProject={handleViewProject} onViewVendor={handleViewVendor} /> : <Navigate to="/proyectos" replace />
                } />

                <Route path="/timeline" element={
                  isDirectorOrAdmin ? <Timeline onViewProject={handleViewProject} /> : <Navigate to="/proyectos" replace />
                } />

                <Route path="/portfolios/report" element={
                  isDirectorOrAdmin ? <PortfolioReport /> : <Navigate to="/proyectos" replace />
                } />

                {/* Rutas compartidas */}
                <Route path="/proveedores" element={
                  <VendorDirectory onViewVendor={handleViewVendor} />
                } />

                <Route path="/proyecto/:id" element={
                  <ProjectDetailWrapper onBack={handleBack} />
                } />

                <Route path="/proveedor/:id" element={
                  <Vendor360Wrapper onBack={handleBack} />
                } />

                <Route path="/lecciones" element={<GeneralLessonsPage />} />

                {/* Ruta exclusiva de Administración */}
                <Route path="/admin" element={
                  isAdmin ? <AdminPanel /> : <Navigate to="/proyectos" replace />
                } />

                <Route path="*" element={<Navigate to="/proyectos" replace />} />
              </Routes>
            </React.Suspense>
          </div>
        </div>

        {/* Assistant Sidebar Rail - right side, same behavior as nav-rail */}
        <PendingAssistantDrawer
          isOpen={isAssistantOpen}
          onClose={() => setIsAssistantOpen(false)}
          daysFilter={assistantDaysFilter}
          setDaysFilter={setAssistantDaysFilter}
          t={t}
          getAuthHeaders={getAuthHeaders}
          onOpenReportModal={handleOpenReportModal}
          onEditTask={handleEditTask}
          refreshTrigger={assistantRefreshTrigger}
          onDataChanged={fetchBadgeCount}
        />
      </div>

      {/* Email Report Modal from Assistant */}
      {reportModalState.isOpen && (
        <EmailReportModal
          isOpen={reportModalState.isOpen}
          onClose={() => setReportModalState({ isOpen: false, project: null, plan: null })}
          project={reportModalState.project}
          committeeTitle={reportModalState.plan?.titulo || 'Plan de Comunicación'}
          contacts={reportModalState.plan?.Contactos || []}
          planId={reportModalState.plan?.id}
          getAuthHeaders={getAuthHeaders}
          onLogSent={fetchBadgeCount}
        />
      )}

      {/* Task Modal from Assistant */}
      {taskModalState.isOpen && (
        <TaskModal
          isOpen={taskModalState.isOpen}
          onClose={() => setTaskModalState({ isOpen: false, task: null, projectId: null })}
          projectId={taskModalState.projectId}
          task={taskModalState.task}
          getAuthHeaders={getAuthHeaders}
          onSuccess={handleTaskSaved}
        />
      )}
    </div>
  );
}

function AppConsumer() {
  const { currentPm, loading, isMaintenanceActive, maintenanceMessage, checkMaintenanceStatus, logout, isFirstLoginSelection, setIsFirstLoginSelection, selectedAmbito } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: 'var(--md-sys-color-background)', gap: 16 }}>
        <RefreshCw className="animate-spin" size={32} style={{ color: 'var(--md-sys-color-primary)' }} />
        <span style={{ fontSize: '0.9rem', color: 'var(--md-sys-color-outline)' }}>Iniciando plataforma...</span>
      </div>
    );
  }

  // Si el modo mantenimiento está activo y el usuario NO es ADMINISTRADOR, se bloquea el acceso
  if (isMaintenanceActive && currentPm?.perfil !== 'ADMINISTRADOR') {
    return (
      <MaintenanceScreen
        message={maintenanceMessage}
        onCheckStatus={checkMaintenanceStatus}
        onLogout={currentPm ? logout : null}
      />
    );
  }

  if (!currentPm) {
    return <LoginScreen />;
  }

  if (isFirstLoginSelection || !selectedAmbito) {
    return (
      <>
        <SessionExpiredModal />
        <AmbitoSelectionModal
          isOpen={true}
          onClose={() => setIsFirstLoginSelection(false)}
        />
      </>
    );
  }

  return (
    <>
      <SessionExpiredModal />
      <AmbitoSelectionModal
        isOpen={false}
        onClose={() => setIsFirstLoginSelection(false)}
      />
      <MainAppContent />
    </>
  );
}


export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <MetadataProvider>
            <AppConsumer />
          </MetadataProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
