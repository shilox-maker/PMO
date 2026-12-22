import React from 'react';
import { useTranslation } from 'react-i18next';
import { Sun, Moon, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const LANG_TITLES = { es: 'Español', en: 'English', pt: 'Português' };

export default function LoginPreferences() {
  const { t } = useTranslation();
  const { theme, toggleTheme, language, changeLanguage } = useAuth();

  return (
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
              title={LANG_TITLES[langCode]}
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
  );
}
