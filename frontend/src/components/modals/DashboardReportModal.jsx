import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { generateDashboardReport } from '../../utils/dashboardReportGenerator';
import { useAuth } from '../../context/AuthContext';

export default function DashboardReportModal({ isOpen, onClose, projects, getAuthHeaders }) {
  const { t, i18n } = useTranslation();
  const { currentPm } = useAuth();
  const canSeeDireccion = currentPm && ['ADMINISTRADOR', 'DIRECTOR_GENERAL', 'DIRECTOR'].includes(currentPm.perfil);

  const [loading, setLoading] = useState(false);
  const [highlightDate, setHighlightDate] = useState('');
  const [reportOptions, setReportOptions] = useState({
    resumen: true,
    alcance: true,
    cierre: true,
    hitos: true,
    timeline: true,
    riesgos: true,
    incidencias: true,
    cambios: true,
    lecciones: true
  });

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (!projects || projects.length === 0) return;
    setLoading(true);

    try {
      const detailedProjects = await Promise.all(
        projects.map(async (p) => {
          // Fetch project details
          const projRes = await fetch(`${import.meta.env.VITE_API_URL}/projects/${p.id_proyecto}`, {
            headers: getAuthHeaders()
          });
          const projData = await projRes.json();

          // Fetch project comments (Operational)
          const commRes = await fetch(`${import.meta.env.VITE_API_URL}/projects/${p.id_proyecto}/comments`, {
            headers: getAuthHeaders()
          });
          const commData = await commRes.json();

          // Fetch direction comments if Director / Admin
          let dirCommData = [];
          if (canSeeDireccion) {
            try {
              const dirRes = await fetch(`${import.meta.env.VITE_API_URL}/projects/${p.id_proyecto}/direction-comments`, {
                headers: getAuthHeaders()
              });
              if (dirRes.ok) {
                dirCommData = await dirRes.json();
              }
            } catch (e) {
              console.warn('Error fetching direction comments for project in report:', p.id_proyecto, e);
            }
          }

          return { 
            project: projData, 
            comments: Array.isArray(commData) ? commData : [], 
            directionComments: Array.isArray(dirCommData) ? dirCommData : [] 
          };
        })
      );

      generateDashboardReport(detailedProjects, reportOptions, highlightDate || null, canSeeDireccion, t, i18n.language);
      onClose();
    } catch (err) {
      console.error('Error generating consolidated report:', err);
      alert(t('reportModal.error') + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel" style={{ maxWidth: '500px' }}>
        <div className="modal-header">
          <h3 className="modal-title">{t('reportModal.title')}</h3>
          <button className="icon-btn" onClick={onClose} disabled={loading}>✕</button>
        </div>

        <div style={{ padding: '16px 0' }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '180px', gap: 16 }}>
              <RefreshCw className="animate-spin" size={32} style={{ color: 'var(--md-sys-color-primary)' }} />
              <span style={{ fontSize: '0.9rem', color: 'var(--md-sys-color-outline)' }}>
                {t('reportModal.fetchingInfo', { count: projects.length })}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ color: 'var(--md-sys-color-on-surface-variant)', fontSize: '0.85rem' }}>
                {t('reportModal.subtitle')}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  { id: 'resumen', label: t('reportModal.optResumen') },
                  { id: 'alcance', label: t('reportModal.optAlcance') },
                  { id: 'cierre', label: t('reportModal.optCierre') },
                  { id: 'hitos', label: t('reportModal.optHitos') },
                  { id: 'timeline', label: t('reportModal.optTimeline') },
                  { id: 'riesgos', label: t('reportModal.optRiesgos') },
                  { id: 'incidencias', label: t('reportModal.optIncidencias') },
                  { id: 'cambios', label: t('reportModal.optCambios') },
                  { id: 'lecciones', label: t('reportModal.optLecciones') }
                ].map((opt) => (
                  <label 
                    key={opt.id} 
                    className="m3-checkbox-label" 
                    style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    <input
                      type="checkbox"
                      checked={reportOptions[opt.id]}
                      onChange={(e) => setReportOptions({ ...reportOptions, [opt.id]: e.target.checked })}
                      className="m3-checkbox"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div style={{ borderTop: '1px solid var(--md-sys-color-outline-variant)', paddingTop: 16, marginTop: 8 }}>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: 6, display: 'block' }}>
                  {t('reportModal.highlightFrom')}
                </label>
                <input 
                  type="date" 
                  value={highlightDate} 
                  onChange={(e) => setHighlightDate(e.target.value)}
                  className="m3-input"
                  style={{ height: '40px' }}
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)', marginTop: 4, display: 'block' }}>
                  {t('reportModal.highlightNote')}
                </span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 16, justifyContent: 'flex-end', marginTop: 12 }}>
          <button 
            type="button" 
            className="m3-btn m3-btn-outline" 
            onClick={onClose} 
            disabled={loading}
          >
            {t('reportModal.cancel')}
          </button>
          <button 
            type="button" 
            className="m3-btn m3-btn-primary" 
            onClick={handleGenerate}
            disabled={loading || !Object.values(reportOptions).some(Boolean)}
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {loading && <RefreshCw className="animate-spin" size={16} />}
            {loading ? t('reportModal.processing') : t('reportModal.generate')}
          </button>
        </div>
      </div>
    </div>
  );
}
