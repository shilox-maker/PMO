import React from 'react';
import { useTranslation } from 'react-i18next';
import { HelpCircle } from 'lucide-react';
import { RACI_COLORS } from '../utils/raciColors';

// Leyenda plegable con el significado y un ejemplo de cada rol RACI
export default function RaciLegend({ style }) {
  const { t } = useTranslation();

  return (
    <details style={{ fontSize: '0.8rem', color: 'var(--md-sys-color-on-surface-variant)', ...style }}>
      <summary style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--md-sys-color-primary)', fontWeight: 600 }}>
        <HelpCircle size={14} />
        {t('raciLegend.title')}
      </summary>
      <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {['R', 'A', 'C', 'I'].map(char => (
          <li key={char} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <span style={{
              flexShrink: 0, width: 20, height: 20, lineHeight: '20px', borderRadius: '50%', textAlign: 'center',
              fontSize: '0.7rem', fontWeight: 'bold', backgroundColor: RACI_COLORS[char].bg, color: RACI_COLORS[char].color
            }}>
              {char}
            </span>
            <span>{t(`raciLegend.${char}`)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
