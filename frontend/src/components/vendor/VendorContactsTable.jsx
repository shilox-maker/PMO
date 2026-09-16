import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, Search, Plus, Edit2, Trash2, Phone, Mail, X, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSortedData } from '../../utils/sorting';

export default function VendorContactsTable({ 
  contacts = [], 
  onAddContact, 
  onEditContact, 
  onDeleteContact 
}) {
  const { t } = useTranslation();
  const { canWrite } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [contactsSort, setContactsSort] = useState({ key: 'nombre', direction: 'asc' });

  const handleSort = (key) => {
    setContactsSort(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const renderSortHeader = (label, key, extraStyle = {}) => {
    const isSorted = contactsSort.key === key;
    return (
      <th 
        onClick={() => handleSort(key)} 
        style={{ cursor: 'pointer', userSelect: 'none', ...extraStyle }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {label}
          {isSorted ? (
            contactsSort.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
          ) : (
            <ArrowUpDown size={14} style={{ opacity: 0.3 }} />
          )}
        </div>
      </th>
    );
  };

  // Filter across the 4 fields: Nombre Completo, Puesto / Cargo, Teléfono, Email
  const filteredContacts = contacts.filter(c => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    const fullName = `${c.nombre || ''} ${c.apellidos || ''}`.toLowerCase();
    const puesto = (c.puesto || '').toLowerCase();
    const telefono = (c.telefono || '').toLowerCase();
    const email = (c.email || '').toLowerCase();

    return fullName.includes(query) || 
           puesto.includes(query) || 
           telefono.includes(query) || 
           email.includes(query);
  });

  const sortedContacts = getSortedData(filteredContacts, contactsSort);

  return (
    <div className="m3-card glass-panel">
      {/* Header bar with Title, Search and New Contact button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Users style={{ color: 'var(--md-sys-color-primary)' }} />
          <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>
            {t('vendorDirectory.contactsCount', { count: contacts.length })}
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {/* Search input filtering across all 4 fields */}
          <div 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 8, 
              padding: '6px 14px', 
              backgroundColor: 'var(--md-sys-color-surface-container-high)', 
              borderRadius: '20px', 
              border: '1px solid var(--md-sys-color-outline-variant)',
              minWidth: '240px'
            }}
          >
            <Search size={16} style={{ color: 'var(--md-sys-color-outline)', flexShrink: 0 }} />
            <input
              type="text"
              placeholder={t('vendor360.searchContactsPlaceholder', 'Buscar por nombre, cargo, teléfono o email...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ 
                border: 'none', 
                background: 'transparent', 
                outline: 'none', 
                fontSize: '0.85rem', 
                width: '100%', 
                color: 'var(--md-sys-color-on-surface)' 
              }}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')} 
                className="icon-btn" 
                style={{ width: 20, height: 20, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--md-sys-color-outline)' }}
                title={t('common.clear', 'Limpiar')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* New Contact Action Button */}
          {canWrite && (
            <button 
              className="m3-btn m3-btn-primary" 
              onClick={onAddContact}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', fontSize: '0.85rem' }}
            >
              <Plus size={16} />
              <span>{t('vendor360.newContact', 'Nuevo Contacto')}</span>
            </button>
          )}
        </div>
      </div>

      {contacts.length === 0 ? (
        <p style={{ color: 'var(--md-sys-color-outline)' }}>
          {t('vendorDirectory.noContacts', 'No se han agregado contactos de enlace técnico.')}
        </p>
      ) : filteredContacts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--md-sys-color-outline)' }}>
          <p style={{ marginBottom: 8 }}>{t('vendor360.noContactsMatch', 'No se encontraron contactos que coincidan con la búsqueda.')}</p>
          <button 
            className="m3-btn m3-btn-outline" 
            onClick={() => setSearchQuery('')}
            style={{ fontSize: '0.8rem', padding: '4px 12px' }}
          >
            {t('portfolioDashboard.clearFilter', 'Limpiar Filtro')}
          </button>
        </div>
      ) : (
        <div className="m3-table-wrapper">
          <table className="m3-table">
            <thead>
              <tr>
                {renderSortHeader(t('vendor360.firstName', 'Nombre y Apellidos'), 'nombre', { minWidth: '160px' })}
                {renderSortHeader(t('vendor360.position', 'Puesto / Cargo'), 'puesto')}
                {renderSortHeader(t('vendorDirectory.generalPhone', 'Teléfono'), 'telefono')}
                {renderSortHeader(t('vendorDirectory.email', 'Email'), 'email')}
                {canWrite && <th style={{ textAlign: 'right', minWidth: '90px' }}>{t('projectsTable.actions', 'Acciones')}</th>}
              </tr>
            </thead>
            <tbody>
              {sortedContacts.map(c => (
                <tr key={c.id_contacto}>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {c.nombre} {c.apellidos}
                  </td>
                  <td style={{ fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant)' }}>
                    {c.puesto || '—'}
                  </td>
                  <td>
                    {c.telefono ? (
                      <a 
                        href={`tel:${c.telefono}`} 
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'inherit', textDecoration: 'none' }}
                        title={c.telefono}
                      >
                        <Phone size={13} style={{ color: 'var(--md-sys-color-primary)', flexShrink: 0 }} />
                        <span>{c.telefono}</span>
                      </a>
                    ) : (
                      <span style={{ color: 'var(--md-sys-color-outline)' }}>—</span>
                    )}
                  </td>
                  <td>
                    {c.email ? (
                      <a 
                        href={`mailto:${c.email}`} 
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--md-sys-color-primary)', textDecoration: 'none', fontWeight: 500 }}
                        title={c.email}
                      >
                        <Mail size={13} style={{ flexShrink: 0 }} />
                        <span>{c.email}</span>
                      </a>
                    ) : (
                      <span style={{ color: 'var(--md-sys-color-outline)' }}>—</span>
                    )}
                  </td>
                  {canWrite && (
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                        <button 
                          className="icon-btn" 
                          onClick={() => onEditContact(c)} 
                          title={t('vendor360.editContact', 'Editar Contacto')}
                          style={{ width: 30, height: 30, color: 'var(--md-sys-color-primary)' }}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button 
                          className="icon-btn" 
                          onClick={() => onDeleteContact(c.id_contacto)} 
                          title={t('common.delete', 'Eliminar')}
                          style={{ width: 30, height: 30, color: 'var(--color-rag-red)' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
