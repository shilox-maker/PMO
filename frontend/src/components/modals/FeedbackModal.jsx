import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { API_URL } from '../../config/api';
import DOMPurify from 'dompurify';
import { compressHtmlImages } from '../../utils/imageCompressor';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  MessageSquarePlus, Bug, Lightbulb, Search, X, CheckCircle2,
  Clock, AlertCircle, ArrowRight, ShieldCheck, Trash2, Send,
  Filter, Sparkles, User, ExternalLink, RefreshCw
} from 'lucide-react';
import './FeedbackModal.css';

const QUILL_MODULES = {
  toolbar: [
    ['bold', 'italic', 'underline', 'strike'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'image', 'clean']
  ]
};

const QUILL_FORMATS = [
  'bold', 'italic', 'underline', 'strike',
  'list', 'link', 'image'
];

export default function FeedbackModal({ isOpen, onClose, onFeedbackCreated }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { currentPm, getAuthHeaders } = useAuth();

  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'new'
  const [feedbacks, setFeedbacks] = useState([]);
  const [openCount, setOpenCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filtros
  const [filterTipo, setFilterTipo] = useState('ALL'); // 'ALL' | 'incidencia' | 'mejora'
  const [filterEstado, setFilterEstado] = useState('ALL'); // 'ALL' | 'abierto' | 'cerrado'
  const [filterSoloMios, setFilterSoloMios] = useState(false);

  // Formulario de nuevo reporte
  const [formTipo, setFormTipo] = useState('incidencia');
  const [formTitulo, setFormTitulo] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Gestión de estado Admin
  const [adminEditingId, setAdminEditingId] = useState(null);
  const [adminStatusVal, setAdminStatusVal] = useState('cerrado');
  const [adminNoteVal, setAdminNoteVal] = useState('');
  const [adminSaving, setAdminSaving] = useState(false);

  const isAdmin = currentPm && ['ADMINISTRADOR', 'DIRECTOR_GENERAL'].includes(currentPm.perfil);

  // Cargar listado de reportes
  const fetchFeedbacks = useCallback(async () => {
    if (!isOpen) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/feedbacks`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setFeedbacks(data.feedbacks || []);
        setOpenCount(data.openCount || 0);
      }
    } catch (err) {
      console.error('Error al cargar feedback:', err);
    } finally {
      setLoading(false);
    }
  }, [isOpen, getAuthHeaders]);

  useEffect(() => {
    if (isOpen) {
      fetchFeedbacks();
      setFormError('');
      setFormSuccess('');
      setAdminEditingId(null);
    }
  }, [isOpen, fetchFeedbacks]);

  // Enviar nuevo reporte
  const handleSubmitNew = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!formTitulo.trim()) {
      setFormError(t('feedback.titleRequired', 'El título es obligatorio.'));
      return;
    }

    // Comprobar que la descripción no esté vacía (Quill suele poner <p><br></p>)
    const textOnly = formDescripcion.replace(/<[^>]*>?/gm, '').trim();
    const hasImage = formDescripcion.includes('<img');
    if (!textOnly && !hasImage) {
      setFormError(t('feedback.descRequired', 'La descripción detallada es obligatoria.'));
      return;
    }

    setFormSubmitting(true);
    try {
      const optimizedDescription = await compressHtmlImages(formDescripcion);

      const res = await fetch(`${API_URL}/feedbacks`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tipo: formTipo,
          titulo: formTitulo.trim(),
          descripcion: optimizedDescription,
          url_origen: location.pathname + location.search
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar el reporte');
      }

      setFormSuccess(t('feedback.savedSuccess', 'Reporte registrado correctamente.'));
      setFormTitulo('');
      setFormDescripcion('');
      setFormTipo('incidencia');
      
      if (onFeedbackCreated) {
        onFeedbackCreated();
      }

      // Refrescar lista y pasar a pestaña de lista
      fetchFeedbacks();
      setTimeout(() => {
        setActiveTab('list');
        setFormSuccess('');
      }, 1200);

    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormSubmitting(false);
    }
  };

  // Guardar cambio de estado de Admin
  const handleSaveAdminStatus = async (feedbackId) => {
    setAdminSaving(true);
    try {
      const res = await fetch(`${API_URL}/feedbacks/${feedbackId}/status`, {
        method: 'PATCH',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          estado: adminStatusVal,
          nota_resolucion: adminNoteVal
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al actualizar estado');
      }

      setAdminEditingId(null);
      fetchFeedbacks();
      if (onFeedbackCreated) onFeedbackCreated();
    } catch (err) {
      alert(err.message);
    } finally {
      setAdminSaving(false);
    }
  };

  // Eliminar reporte
  const handleDeleteFeedback = async (id) => {
    if (!window.confirm(t('feedback.confirmDelete', '¿Deseas eliminar este reporte?'))) return;

    try {
      const res = await fetch(`${API_URL}/feedbacks/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        fetchFeedbacks();
        if (onFeedbackCreated) onFeedbackCreated();
      }
    } catch (err) {
      console.error('Error al eliminar feedback:', err);
    }
  };

  // Filtrado reactivo en frontend
  const filteredFeedbacks = useMemo(() => {
    return feedbacks.filter(item => {
      // Filtro Tipo
      if (filterTipo !== 'ALL' && item.tipo !== filterTipo) return false;
      // Filtro Estado
      if (filterEstado !== 'ALL' && item.estado !== filterEstado) return false;
      // Filtro Solo Míos
      if (filterSoloMios && currentPm && item.id_usuario !== currentPm.id_usuario) return false;
      // Búsqueda
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = item.titulo?.toLowerCase().includes(query);
        const matchesDesc = item.descripcion?.toLowerCase().includes(query);
        const matchesAuthor = item.usuario_nombre?.toLowerCase().includes(query) || item.Autor?.nombre?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc && !matchesAuthor) return false;
      }
      return true;
    });
  }, [feedbacks, filterTipo, filterEstado, filterSoloMios, searchQuery, currentPm]);

  if (!isOpen) return null;

  return createPortal(
    <div className="feedback-modal-overlay" onClick={onClose}>
      <div className="feedback-modal-container" onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div className="feedback-modal-header">
          <div className="feedback-header-title">
            <div className="feedback-header-icon">
              <MessageSquarePlus size={22} />
            </div>
            <div>
              <h2>{t('feedback.modalTitle', 'Buzón de Incidencias y Mejoras')}</h2>
              <p>{t('feedback.modalSubtitle', 'Consulta lo reportado por la comunidad o añade una incidencia / mejora.')}</p>
            </div>
          </div>
          <button className="feedback-close-btn" onClick={onClose} title={t('common.close')}>
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="feedback-tabs">
          <button
            className={`feedback-tab-btn ${activeTab === 'list' ? 'active' : ''}`}
            onClick={() => setActiveTab('list')}
          >
            <Filter size={16} />
            {t('feedback.tabList', 'Reportes de la Comunidad')}
            <span className="feedback-tab-badge">{feedbacks.length}</span>
          </button>
          <button
            className={`feedback-tab-btn ${activeTab === 'new' ? 'active' : ''}`}
            onClick={() => setActiveTab('new')}
          >
            <Sparkles size={16} />
            {t('feedback.tabNew', 'Nuevo Reporte')}
          </button>
        </div>

        {/* Body */}
        <div className="feedback-modal-body">
          {activeTab === 'list' ? (
            <>
              {/* Barra de Búsqueda y Filtros */}
              <div className="feedback-filter-bar">
                <div className="feedback-search-wrapper">
                  <Search size={18} className="feedback-search-icon" />
                  <input
                    type="text"
                    className="feedback-search-input"
                    placeholder={t('feedback.searchPlaceholder', 'Buscar por título, descripción o usuario...')}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      style={{ position: 'absolute', right: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--md-sys-color-outline)' }}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <div className="feedback-chips-row">
                  <button
                    className={`feedback-chip ${filterTipo === 'ALL' && filterEstado === 'ALL' && !filterSoloMios ? 'active' : ''}`}
                    onClick={() => { setFilterTipo('ALL'); setFilterEstado('ALL'); setFilterSoloMios(false); }}
                  >
                    {t('feedback.filterAll', 'Todos')}
                  </button>
                  <button
                    className={`feedback-chip ${filterTipo === 'incidencia' ? 'active' : ''}`}
                    onClick={() => setFilterTipo(filterTipo === 'incidencia' ? 'ALL' : 'incidencia')}
                  >
                    <Bug size={13} />
                    {t('feedback.filterIssues', 'Incidencias')}
                  </button>
                  <button
                    className={`feedback-chip ${filterTipo === 'mejora' ? 'active' : ''}`}
                    onClick={() => setFilterTipo(filterTipo === 'mejora' ? 'ALL' : 'mejora')}
                  >
                    <Lightbulb size={13} />
                    {t('feedback.filterImprovements', 'Mejoras')}
                  </button>
                  <button
                    className={`feedback-chip ${filterEstado === 'abierto' ? 'active' : ''}`}
                    onClick={() => setFilterEstado(filterEstado === 'abierto' ? 'ALL' : 'abierto')}
                  >
                    <span className="badge-pulse-dot" style={{ width: 6, height: 6 }} />
                    {t('feedback.filterOpen', 'Abiertos')}
                  </button>
                  <button
                    className={`feedback-chip ${filterEstado === 'cerrado' ? 'active' : ''}`}
                    onClick={() => setFilterEstado(filterEstado === 'cerrado' ? 'ALL' : 'cerrado')}
                  >
                    <CheckCircle2 size={13} />
                    {t('feedback.filterClosed', 'Cerrados')}
                  </button>
                  <button
                    className={`feedback-chip ${filterSoloMios ? 'active' : ''}`}
                    onClick={() => setFilterSoloMios(!filterSoloMios)}
                  >
                    <User size={13} />
                    {t('feedback.filterMine', 'Mis Reportes')}
                  </button>
                </div>
              </div>

              {/* Listado de Tarjetas */}
              {loading ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--md-sys-color-outline)' }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', display: 'block' }} />
                  {t('common.loading')}
                </div>
              ) : filteredFeedbacks.length === 0 ? (
                <div className="feedback-empty-state">
                  <div className="feedback-empty-icon">
                    <MessageSquarePlus size={28} />
                  </div>
                  <h4 style={{ margin: 0, fontWeight: 600 }}>{t('feedback.emptyTitle', 'No hay reportes que coincidan.')}</h4>
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>{t('feedback.emptyDesc', 'Sé el primero en reportar una incidencia o proponer una mejora.')}</p>
                  <button
                    className="m3-btn m3-btn-primary"
                    onClick={() => setActiveTab('new')}
                    style={{ marginTop: 8 }}
                  >
                    <Sparkles size={16} />
                    {t('feedback.tabNew', 'Nuevo Reporte')}
                  </button>
                </div>
              ) : (
                <div className="feedback-list">
                  {filteredFeedbacks.map(item => {
                    const isOwner = currentPm && item.id_usuario === currentPm.id_usuario;
                    const isClosed = item.estado === 'cerrado';
                    const isEditingThis = adminEditingId === item.id_feedback;
                    const dateFormatted = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '';

                    return (
                      <div key={item.id_feedback} className="feedback-card">
                        <div className="feedback-card-header">
                          <div className="feedback-card-title-group">
                            <div className="feedback-badges-group">
                              <span className={`badge-type ${item.tipo}`}>
                                {item.tipo === 'incidencia' ? <Bug size={12} /> : <Lightbulb size={12} />}
                                {item.tipo === 'incidencia' ? t('feedback.typeIssue', 'Incidencia') : t('feedback.typeImprovement', 'Mejora')}
                              </span>
                              <span className={`badge-status ${item.estado}`}>
                                {item.estado === 'abierto' ? (
                                  <>
                                    <span className="badge-pulse-dot" />
                                    {t('feedback.statusOpen', 'Abierto')}
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 size={12} />
                                    {t('feedback.statusClosed', 'Cerrado')}
                                  </>
                                )}
                              </span>
                            </div>
                            <h3 className="feedback-card-title">{item.titulo}</h3>
                            <div className="feedback-card-meta">
                              <span>{t('feedback.reportedBy', { author: item.usuario_nombre || item.Autor?.nombre || 'Usuario', date: dateFormatted })}</span>
                              {item.url_origen && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, opacity: 0.8 }}>
                                  • <ExternalLink size={11} /> {item.url_origen}
                                </span>
                              )}
                            </div>
                          </div>

                          {(isAdmin || (isOwner && !isClosed)) && (
                            <button
                              onClick={() => handleDeleteFeedback(item.id_feedback)}
                              title={t('common.delete')}
                              style={{ background: 'none', border: 'none', color: 'var(--md-sys-color-outline)', cursor: 'pointer', padding: 4 }}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>

                        {/* Descripción enriquecida */}
                        <div
                          className="feedback-card-content"
                          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.descripcion) }}
                        />

                        {/* Caja de Resolución de Administrador si está cerrado o tiene nota */}
                        {item.nota_resolucion && (
                          <div className="feedback-resolution-box">
                            <div className="feedback-resolution-header">
                              <ShieldCheck size={14} />
                              <span>{t('feedback.adminResolutionTitle', 'Resolución de Administración')}</span>
                              {item.Resolutor && (
                                <span style={{ fontSize: '0.72rem', fontWeight: 'normal', opacity: 0.85, marginLeft: 'auto' }}>
                                  {t('feedback.resolvedBy', { resolver: item.Resolutor.nombre, date: item.fecha_resolucion ? new Date(item.fecha_resolucion).toLocaleDateString() : '' })}
                                </span>
                              )}
                            </div>
                            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.nota_resolucion) }} />
                          </div>
                        )}

                        {/* Panel de Gestión para Administradores */}
                        {isAdmin && (
                          <>
                            {isEditingThis ? (
                              <div style={{ marginTop: 10, padding: 12, borderRadius: 10, background: 'var(--md-sys-color-surface-container-highest, rgba(0,0,0,0.05))', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>{t('feedback.changeStatusTo', 'Cambiar estado a:')}</label>
                                  <select
                                    className="m3-input"
                                    style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                                    value={adminStatusVal}
                                    onChange={e => setAdminStatusVal(e.target.value)}
                                  >
                                    <option value="abierto">{t('feedback.statusOpen', 'Abierto')}</option>
                                    <option value="cerrado">{t('feedback.statusClosed', 'Cerrado')}</option>
                                  </select>
                                </div>
                                <div>
                                  <textarea
                                    className="m3-input"
                                    rows={2}
                                    placeholder={t('feedback.adminResolutionPlaceholder', 'Nota de resolución (ej. Corregido en v4.3.1)...')}
                                    value={adminNoteVal}
                                    onChange={e => setAdminNoteVal(e.target.value)}
                                    style={{ width: '100%', fontSize: '0.8rem' }}
                                  />
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                  <button
                                    className="m3-btn m3-btn-outline"
                                    style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                                    onClick={() => setAdminEditingId(null)}
                                  >
                                    {t('common.cancel')}
                                  </button>
                                  <button
                                    className="m3-btn m3-btn-primary"
                                    style={{ fontSize: '0.75rem', padding: '4px 12px' }}
                                    onClick={() => handleSaveAdminStatus(item.id_feedback)}
                                    disabled={adminSaving}
                                  >
                                    {adminSaving ? t('common.saving') : t('feedback.saveStatus', 'Guardar Estado')}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="feedback-admin-actions">
                                <button
                                  className="m3-btn m3-btn-outline"
                                  style={{ fontSize: '0.75rem', padding: '3px 10px', height: 'auto' }}
                                  onClick={() => {
                                    setAdminEditingId(item.id_feedback);
                                    setAdminStatusVal(item.estado === 'abierto' ? 'cerrado' : 'abierto');
                                    setAdminNoteVal(item.nota_resolucion || '');
                                  }}
                                >
                                  <ShieldCheck size={13} />
                                  {t('feedback.adminAction', 'Gestionar Estado')}
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* Formulario de Nuevo Reporte */
            <form onSubmit={handleSubmitNew} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {formError && (
                <div style={{ backgroundColor: 'rgba(255,69,58,0.1)', color: '#d32f2f', padding: '10px 14px', borderRadius: 10, fontSize: '0.825rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}
              {formSuccess && (
                <div style={{ backgroundColor: 'rgba(52,199,89,0.1)', color: '#16a34a', padding: '10px 14px', borderRadius: 10, fontSize: '0.825rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} />
                  <span>{formSuccess}</span>
                </div>
              )}

              {/* Selector de Tipo */}
              <div className="feedback-form-group">
                <label className="feedback-form-label">{t('common.type', 'Tipo de Solicitud')}</label>
                <div className="feedback-form-type-selector">
                  <label className={`feedback-type-option ${formTipo === 'incidencia' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="feedback_tipo"
                      value="incidencia"
                      checked={formTipo === 'incidencia'}
                      onChange={() => setFormTipo('incidencia')}
                    />
                    <div>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Bug size={16} color="#d32f2f" />
                        {t('feedback.typeIssue', 'Incidencia / Error')}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>
                        {t('feedback.typeIssueDesc', 'Reportar un error visual, fallo o comportamiento inesperado.')}
                      </div>
                    </div>
                  </label>

                  <label className={`feedback-type-option ${formTipo === 'mejora' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="feedback_tipo"
                      value="mejora"
                      checked={formTipo === 'mejora'}
                      onChange={() => setFormTipo('mejora')}
                    />
                    <div>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Lightbulb size={16} color="#0284c7" />
                        {t('feedback.typeImprovement', 'Propuesta de Mejora')}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>
                        {t('feedback.typeImprovementDesc', 'Sugerir una nueva característica o cambio para agilizar el trabajo.')}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Título */}
              <div className="feedback-form-group">
                <label className="feedback-form-label">{t('feedback.fieldTitle', 'Título')} *</label>
                <input
                  type="text"
                  className="m3-input"
                  placeholder={t('feedback.fieldTitlePlaceholder', 'Ej: Error al exportar tabla a Excel...')}
                  value={formTitulo}
                  onChange={e => setFormTitulo(e.target.value)}
                  maxLength={255}
                  required
                />
              </div>

              {/* Editor WYSIWYG */}
              <div className="feedback-form-group">
                <label className="feedback-form-label">{t('feedback.fieldDescription', 'Descripción Detallada')} *</label>
                <div className="feedback-quill-wrapper">
                  <ReactQuill
                    theme="snow"
                    value={formDescripcion}
                    onChange={setFormDescripcion}
                    modules={QUILL_MODULES}
                    formats={QUILL_FORMATS}
                    placeholder={t('feedback.fieldDescriptionPlaceholder', 'Explica detalladamente la situación o propuesta. Puedes pegar capturas de pantalla directamente aquí...')}
                  />
                </div>
              </div>

              {/* Contexto capturado */}
              <div className="feedback-context-alert">
                <AlertCircle size={15} />
                <span>
                  {t('feedback.autoContextNote', 'Se registrará automáticamente la pantalla actual y tus datos de usuario para facilitar el diagnóstico.')}
                  <strong> ({location.pathname})</strong>
                </span>
              </div>

              {/* Botones de acción */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
                <button
                  type="button"
                  className="m3-btn m3-btn-outline"
                  onClick={() => setActiveTab('list')}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="m3-btn m3-btn-primary"
                  disabled={formSubmitting || !formTitulo.trim()}
                  style={{ minWidth: 160 }}
                >
                  <Send size={16} />
                  {formSubmitting ? t('feedback.submitting', 'Enviando...') : t('feedback.submitBtn', 'Enviar Reporte')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
