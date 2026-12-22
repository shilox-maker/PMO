import { ShieldAlert, AlertTriangle, Edit2 } from 'lucide-react';

export default function PendingRisksSection({ riesgos, t, onViewRisk }) {
  if (!riesgos || riesgos.length === 0) return null;

  return (
    <div>
      <div className="assistant-section-title">
        <ShieldAlert size={12} style={{ color: 'var(--color-rag-red)' }} />
        <span>{t('assistant.risksHeader', 'Revisión de Riesgos')}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {riesgos.map(risk => (
          <div
            key={risk.id_riesgo}
            className={`assistant-item-card ${risk.isOverdue ? 'overdue' : ''}`}
            style={{ justifyContent: 'space-between' }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="assistant-item-title">{risk.titulo_riesgo}</div>
              <div className={`assistant-item-meta ${risk.isOverdue ? 'overdue' : ''}`}>
                {risk.isOverdue && <AlertTriangle size={12} />}
                <span>
                  {risk.isOverdue ? t('assistant.overdue', 'Vencida') : t('assistant.nextReview', 'Próxima revisión')}: {risk.fecha_proxima_revision ? new Date(risk.fecha_proxima_revision + 'T12:00:00').toLocaleDateString() : ''}
                </span>
              </div>
            </div>
            <button
              onClick={() => onViewRisk && onViewRisk(risk)}
              className="assistant-close-btn"
              style={{ padding: 4, flexShrink: 0, alignSelf: 'center', color: 'var(--md-sys-color-primary)' }}
              title={t('assistant.viewRisk', 'Ver riesgo')}
            >
              <Edit2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
