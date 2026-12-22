import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { 
  ShieldAlert, BookOpen, Layers, ArrowLeft, RefreshCw,
  ArrowUp, ArrowDown, ArrowUpDown, ExternalLink
} from 'lucide-react';
import { getSortedData } from '../utils/sorting';
import AddVendorContactModal from '../components/modals/AddVendorContactModal';
import VendorContactsTable from '../components/vendor/VendorContactsTable';
import VendorGeneralInfoCard from '../components/vendor/VendorGeneralInfoCard';

export default function Vendor360({ vendorId, onBack, onViewProject }) {
  const { t } = useTranslation();
  const { getAuthHeaders } = useAuth();
  
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Sorting states
  const [projectsSort, setProjectsSort] = useState({ key: 'id_proyecto', direction: 'asc' });
  const [incidentsSort, setIncidentsSort] = useState({ key: 'id_incidencia', direction: 'desc' });

  // Modal state
  const [showContactModal, setShowContactModal] = useState(false);
  const [selectedContact, setSelectedContact] = useState(null);

  const handleProjectsSort = (key) => {
    setProjectsSort(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleIncidentsSort = (key) => {
    setIncidentsSort(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const renderSortHeader = (label, key, sortConfig, onSort, extraStyle = {}) => {
    const isSorted = sortConfig.key === key;
    return (
      <th 
        onClick={() => onSort(key)} 
        style={{ cursor: 'pointer', userSelect: 'none', ...extraStyle }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {label}
          {isSorted ? (
            sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
          ) : (
            <ArrowUpDown size={14} style={{ opacity: 0.3 }} />
          )}
        </div>
      </th>
    );
  };

  const fetchVendorData = () => {
    setLoading(true);
    fetch(`${import.meta.env.VITE_API_URL}/vendors/${vendorId}`, {
      headers: getAuthHeaders()
    })
      .then(async res => {
        const result = await res.json();
        if (!res.ok || !result || result.error || !result.vendor) {
          throw new Error(result?.error || 'Error al cargar el proveedor');
        }
        setData(result);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching vendor 360 view:', err);
        setData(null);
        setLoading(false);
      });
  };

  useEffect(() => {
    if (vendorId) {
      fetchVendorData();
    }
  }, [vendorId]);

  const handleOpenAddContact = () => {
    setSelectedContact(null);
    setShowContactModal(true);
  };

  const handleOpenEditContact = (contact) => {
    setSelectedContact(contact);
    setShowContactModal(true);
  };

  const handleSaveVendor = async (updatedFields) => {
    const res = await fetch(`${import.meta.env.VITE_API_URL}/vendors/${vendorId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(updatedFields)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Error al actualizar el proveedor');
    setData(prev => prev ? ({
      ...prev,
      vendor: { ...prev.vendor, ...json }
    }) : prev);
  };

  const handleDeleteContact = (contactId) => {
    if (!window.confirm(t('vendor360.deleteContactConfirm'))) return;

    fetch(`${import.meta.env.VITE_API_URL}/contacts/${contactId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
      .then(res => res.json())
      .then(() => {
        fetchVendorData();
      })
      .catch(err => console.error('Error deleting contact:', err));
  };


  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', gap: 16 }}>
        <RefreshCw className="animate-spin" size={32} style={{ color: 'var(--md-sys-color-primary)' }} />
        <span>{t('vendor360.loading')}</span>
      </div>
    );
  }

  if (!data || !data.vendor) {
    return (
      <div className="m3-card" style={{ textAlign: 'center', padding: 32 }}>
        <p style={{ marginBottom: 16 }}>{t('vendor360.notFound', 'Proveedor no encontrado')}</p>
        <button className="m3-btn m3-btn-primary" onClick={onBack}>
          <ArrowLeft size={16} /> {t('vendor360.back', 'Volver')}
        </button>
      </div>
    );
  }

  const { vendor = {}, projects = [], incidents = [], lessons = [] } = data;

  return (
    <div>
      {/* Header section */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <button className="icon-btn" onClick={onBack}>
          <ArrowLeft size={22} />
        </button>
        <div>
          <span style={{ fontSize: '0.85rem', color: 'var(--md-sys-color-outline)', fontWeight: 600, uppercase: 'true' }}>
            {t('vendor360.partnerFile')}
          </span>
          <h2 className="page-title" style={{ marginTop: -4 }}>{vendor?.nombre_razon_social || '—'}</h2>
        </div>
      </div>

      {/* Main Vendor 360 Split */}
      <div className="detail-grid-split">
        {/* Left wider column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          
          {/* Section 1: Associated Projects */}
          <div className="m3-card glass-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <Layers style={{ color: 'var(--md-sys-color-primary)' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>{t('vendor360.managedProjects', { count: projects.length })}</h3>
            </div>

            {projects.length === 0 ? (
              <p style={{ color: 'var(--md-sys-color-outline)' }}>{t('vendor360.noProjects')}</p>
            ) : (
              <div className="m3-table-wrapper">
                <table className="m3-table">
                  <thead>
                    <tr>
                      {renderSortHeader(t('projectsTable.code'), 'id_proyecto', projectsSort, handleProjectsSort, { minWidth: '135px', whiteSpace: 'nowrap' })}
                      {renderSortHeader(t('projectsTable.name'), 'nombre_proyecto', projectsSort, handleProjectsSort)}
                      {renderSortHeader(t('vendor360.internalPm'), 'PM.nombre', projectsSort, handleProjectsSort)}
                      {renderSortHeader('RAG', 'indicador_rag', projectsSort, handleProjectsSort)}
                      {renderSortHeader(t('projectsTable.budget'), 'calculations.budget_actualizado', projectsSort, handleProjectsSort)}
                      <th>{t('projectsTable.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getSortedData(projects, projectsSort).map(p => (
                      <tr key={p.id_proyecto}>
                        <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{p.id_proyecto}</td>
                        <td style={{ fontWeight: 500 }}>{p.nombre_proyecto}</td>
                        <td>{p.PM?.nombre} {p.PM?.apellidos}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className={`project-rag-dot ${p.indicador_rag}`} style={{ width: 10, height: 10 }}></div>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{p.indicador_rag}</span>
                          </div>
                        </td>
                        <td>{p.calculations?.budget_actualizado.toLocaleString()} €</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="m3-btn m3-btn-outline" onClick={() => onViewProject(p.id_proyecto)} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                              {t('projectsTable.viewFicha')}
                            </button>
                            <button
                              className="m3-btn m3-btn-outline"
                              onClick={() => window.open('/proyecto/' + p.id_proyecto, '_blank')}
                              style={{ padding: '6px', fontSize: '0.8rem' }}
                              title={t('projectsTable.openNewWindow')}
                            >
                              <ExternalLink size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 2: Associated Contacts Table */}
          <VendorContactsTable 
            contacts={vendor.Contactos_Proveedors || []}
            onAddContact={handleOpenAddContact}
            onEditContact={handleOpenEditContact}
            onDeleteContact={handleDeleteContact}
          />

          {/* Section 3: Historical Incidents */}
          <div className="m3-card glass-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <ShieldAlert style={{ color: 'var(--color-rag-red)' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>{t('vendor360.incidentsHistory', { count: incidents.length })}</h3>
            </div>

            {incidents.length === 0 ? (
              <p style={{ color: 'var(--md-sys-color-outline)' }}>{t('vendor360.noIncidents')}</p>
            ) : (
              <div className="m3-table-wrapper">
                <table className="m3-table">
                  <thead>
                    <tr>
                      {renderSortHeader(t('projectsTable.code'), 'id_incidencia', incidentsSort, handleIncidentsSort)}
                      {renderSortHeader(t('projectsTable.name'), 'Proyecto.nombre_proyecto', incidentsSort, handleIncidentsSort)}
                      {renderSortHeader(t('vendor360.incident'), 'titulo', incidentsSort, handleIncidentsSort)}
                      {renderSortHeader(t('vendor360.criticality'), 'criticidad', incidentsSort, handleIncidentsSort)}
                      {renderSortHeader(t('projectsTable.status'), 'estado', incidentsSort, handleIncidentsSort)}
                      {renderSortHeader(t('vendor360.opening'), 'fecha_apertura', incidentsSort, handleIncidentsSort)}
                    </tr>
                  </thead>
                  <tbody>
                    {getSortedData(incidents, incidentsSort).map(inc => (
                      <tr key={inc.id_incidencia}>
                        <td style={{ fontWeight: 700 }}>{inc.id_incidencia}</td>
                        <td>{inc.Proyecto?.nombre_proyecto}</td>
                        <td style={{ fontWeight: 500 }}>
                          <div>{inc.titulo}</div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>
                            {inc.tipo_incidencias}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${
                            inc.criticidad === 'BLOQUEANTE' || inc.criticidad === 'ALTA' 
                              ? 'badge-red' 
                              : inc.criticidad === 'MEDIA' 
                                ? 'badge-orange' 
                                : 'badge-green'
                          }`}>
                            {inc.criticidad}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${inc.estado === 'RESUELTA' ? 'badge-green' : 'badge-blue'}`}>
                            {inc.estado}
                          </span>
                        </td>
                        <td>{inc.fecha_apertura}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 4: Lessons Learned */}
          <div className="m3-card glass-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <BookOpen style={{ color: 'var(--md-sys-color-tertiary)' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>{t('vendor360.lessonsTitle', { count: lessons.length })}</h3>
            </div>

            {lessons.length === 0 ? (
              <p style={{ color: 'var(--md-sys-color-outline)' }}>{t('vendor360.noLessons')}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {lessons.map(lesson => (
                  <div key={lesson.id_leccion} style={{ padding: 16, backgroundColor: 'var(--md-sys-color-surface-container-high)', borderRadius: '16px', border: '1px solid var(--md-sys-color-outline-variant)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <span className="project-id-badge">{lesson.id_leccion}</span>
                      <span className={`badge ${lesson.tipo_leccion === 'BUENA_PRACTICA' ? 'badge-green' : 'badge-red'}`}>
                        {lesson.tipo_leccion.replace('_', ' ')}
                      </span>
                    </div>
                    <h4 style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: 6 }}>{lesson.titulo}</h4>
                    <p style={{ fontSize: '0.85rem', color: 'var(--md-sys-color-outline)', marginBottom: 10 }}>
                      <strong>{t('vendor360.context')}</strong> {lesson.contexto}
                    </p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--md-sys-color-on-surface)' }}>
                      <strong>{t('vendor360.futureRec')}</strong> {lesson.recomendacion_futura}
                    </p>
                    {lesson.Proyecto && (
                      <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>
                        {t('vendor360.originatedIn')} <em>{lesson.Proyecto.nombre_proyecto}</em>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right narrower column (Vendor General Info & Summary Metrics) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <VendorGeneralInfoCard 
            vendor={vendor}
            onSaveVendor={handleSaveVendor}
          />

          <div className="m3-card glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, margin: 0, color: 'var(--md-sys-color-on-surface)' }}>
              {t('dashboards.portfolioSummary', 'Resumen')}
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ padding: '12px', backgroundColor: 'var(--md-sys-color-surface-container-high)', borderRadius: '12px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--md-sys-color-primary)' }}>{projects.length}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>{t('dashboards.totalProjects', 'Proyectos')}</div>
              </div>
              <div style={{ padding: '12px', backgroundColor: 'var(--md-sys-color-surface-container-high)', borderRadius: '12px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--md-sys-color-primary)' }}>{vendor.Contactos_Proveedors?.length || 0}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>{t('vendor360.contactsTitle', { count: '' }).replace(/[()]/g, '').trim()}</div>
              </div>
              <div style={{ padding: '12px', backgroundColor: 'var(--md-sys-color-surface-container-high)', borderRadius: '12px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: incidents.length > 0 ? 'var(--color-rag-red)' : 'var(--color-rag-green)' }}>{incidents.length}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>{t('vendor360.incident', 'Incidencias')}</div>
              </div>
              <div style={{ padding: '12px', backgroundColor: 'var(--md-sys-color-surface-container-high)', borderRadius: '12px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--md-sys-color-tertiary)' }}>{lessons.length}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>{t('vendor360.lessonsTitle', { count: '' }).replace(/[()]/g, '').trim()}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Contact Modal Subcomponent */}
      <AddVendorContactModal 
        isOpen={showContactModal}
        vendorId={vendorId}
        contact={selectedContact}
        getAuthHeaders={getAuthHeaders}
        onClose={() => {
          setShowContactModal(false);
          setSelectedContact(null);
        }}
        onSuccess={fetchVendorData}
      />
    </div>

  );
}
