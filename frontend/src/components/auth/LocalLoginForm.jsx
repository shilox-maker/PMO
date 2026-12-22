import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, Mail } from 'lucide-react';

const inputStyle = {
  padding: '10px 14px',
  fontSize: '0.9rem',
  color: 'var(--md-sys-color-on-surface)',
  backgroundColor: 'var(--md-sys-color-surface-container-high)',
  border: '1px solid var(--md-sys-color-outline-variant)',
  borderRadius: '8px'
};

const labelStyle = { display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--md-sys-color-on-surface)' };

export default function LocalLoginForm({ onSubmit, loading }) {
  const { t } = useTranslation();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(correo, password);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', textAlign: 'left' }}>
      <div className="form-group" style={{ marginBottom: 0 }}>
        <label className="form-label" style={labelStyle}>
          <Mail size={12} /> {t('loginScreen.emailLabel')}
        </label>
        <input
          type="email"
          required
          autoFocus
          className="m3-input"
          style={inputStyle}
          placeholder={t('loginScreen.emailPlaceholder')}
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
      </div>

      <div className="form-group" style={{ marginBottom: 0 }}>
        <label className="form-label" style={labelStyle}>
          <Lock size={12} /> {t('loginScreen.passwordLabel')}
        </label>
        <input
          type="password"
          required
          className="m3-input"
          style={inputStyle}
          placeholder={t('loginScreen.passwordPlaceholder')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="m3-btn"
        style={{
          marginTop: '4px',
          height: '38px',
          backgroundColor: 'transparent',
          color: 'var(--md-sys-color-on-surface)',
          border: '1px solid var(--md-sys-color-outline-variant)',
          borderRadius: '8px',
          fontSize: '0.85rem',
          fontWeight: 600,
          width: '100%',
          cursor: loading ? 'not-allowed' : 'pointer'
        }}
      >
        {loading ? t('loginScreen.submitting') : t('loginScreen.submit')}
      </button>
    </form>
  );
}
