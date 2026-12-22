import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getMsalInstance } from '../../config/msal';
import LocalLoginForm from './LocalLoginForm';
import LoginPreferences from './LoginPreferences';

const MicrosoftLogo = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
    <rect x="0" y="0" width="7" height="7" fill="#f25022" />
    <rect x="9" y="0" width="7" height="7" fill="#7fba00" />
    <rect x="0" y="9" width="7" height="7" fill="#00a4ef" />
    <rect x="9" y="9" width="7" height="7" fill="#ffb900" />
  </svg>
);

export default function LoginScreen() {
  const { t } = useTranslation();
  const { login, loginAzure, theme } = useAuth();
  const [error, setError] = useState('');
  const [showLocal, setShowLocal] = useState(false);
  const [loading, setLoading] = useState(() => {
    // Si la URL viene de la redirección de Microsoft (code= o error=), iniciar con loading=true para evitar parpadeos
    const url = window.location.search + window.location.hash;
    return url.includes('code=') || url.includes('error=');
  });

  const handleLocalLogin = (correo, password) => {
    setError('');
    setLoading(true);
    login(correo, password)
      .catch(err => {
        setError(err.message);
        setShowLocal(true);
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
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '42px', display: 'flex', alignItems: 'center', zIndex: 10 }}>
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
        <div style={{ backgroundColor: '#1A5B36', flexGrow: 1, height: '100%' }}></div>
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

        {/* Acceso principal: Microsoft Entra ID */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            onClick={handleAzureLogin}
            disabled={loading}
            className="m3-btn"
            style={{
              height: '50px',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              backgroundColor: '#1A5B36',
              color: '#ffffff',
              borderRadius: '10px',
              fontSize: '0.95rem',
              fontWeight: 600,
              boxShadow: '0 4px 14px rgba(26, 91, 54, 0.3)',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            <span style={{ display: 'flex', padding: 4, borderRadius: 4, backgroundColor: '#ffffff' }}>
              <MicrosoftLogo size={16} />
            </span>
            {loading ? t('loginScreen.submitting') : t('loginScreen.microsoftButton')}
          </button>
          <span style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>{t('loginScreen.corporateHint')}</span>
        </div>

        {/* Acceso secundario: cuenta local (plegado) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid var(--md-sys-color-outline-variant)', paddingTop: '14px' }}>
          <button
            type="button"
            onClick={() => setShowLocal(v => !v)}
            aria-expanded={showLocal}
            style={{
              alignSelf: 'center',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.78rem',
              color: 'var(--md-sys-color-outline)'
            }}
          >
            {showLocal ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            {t('loginScreen.useLocalAccount')}
          </button>
          {showLocal && <LocalLoginForm onSubmit={handleLocalLogin} loading={loading} />}
        </div>

        <LoginPreferences />
      </div>
    </div>
  );
}
