import { formatDate, formatCurrency } from './reportHtmlComponents';

export const getDashboardStyles = () => `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Inter', system-ui, sans-serif; color: #1a1a2e; background: #fff; padding: 40px; font-size: 13px; line-height: 1.5; }
  @media print {
    body { padding: 20px; }
    .no-print { display: none !important; }
    .summary-page { page-break-after: always; border: none; padding: 0; margin-bottom: 0; }
    .project-card { page-break-after: always; }
  }
  .report-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 3px solid #1a1a2e; }
  .report-header h1 { font-size: 20px; font-weight: 700; color: #1a1a2e; }
  .summary-page { border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; margin-bottom: 24px; background: #fff; page-break-after: always; }
  .summary-kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 12px; }
  .summary-kpi-box { padding: 12px; border-radius: 8px; background: #f8f9fa; border: 1px solid #e9ecef; text-align: center; }
  .summary-kpi-box .label { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 600; margin-bottom: 4px; }
  .summary-kpi-box .value { font-size: 18px; font-weight: 700; }
  .summary-kpi-box.rag-red { background: #ffebeb; border-color: #ffccd5; color: #dc2626; }
  .summary-kpi-box.rag-yellow { background: #fffde6; border-color: #fff2cc; color: #d97706; }
  .summary-kpi-box.rag-green { background: #f0fdf4; border-color: #dcfce7; color: #16a34a; }
  .project-card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px; background: #fff; }
  .project-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .project-card-header h2 { font-size: 15px; font-weight: 700; }
  .project-id-badge { background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-weight: bold; font-size: 11px; }
  .sub-section { margin-top: 16px; }
  .sub-section h3 { font-size: 12px; text-transform: uppercase; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 8px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 12px; }
  .kpi-box { padding: 10px; border-radius: 6px; background: #f8f9fa; border: 1px solid #e9ecef; }
  .kpi-box .label { font-size: 10px; color: #888; text-transform: uppercase; font-weight: 600; margin-bottom: 2px; }
  .kpi-box .value { font-size: 13px; font-weight: 700; }
  .alert-red { color: #dc2626 !important; }
  .alert-green { color: #16a34a !important; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th { padding: 6px 8px; background: #f1f3f5; font-size: 10px; text-transform: uppercase; font-weight: 700; text-align: left; border-bottom: 2px solid #dee2e6; }
  td { padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 11px; }
  .print-btn { position: fixed; top: 20px; right: 20px; padding: 10px 20px; background: #1a1a2e; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-family: 'Inter', sans-serif; font-weight: 600; font-size: 13px; z-index: 100; }
`;

export const renderProjectCard = (project, comments = [], directionComments = [], reportOptions = {}, highlightDate = null, isDirector = false, t = null) => {
  const tr = t || ((key, opts) => key);
  const calc = project.calculations || {};
  const budgetInitial = parseFloat(project.budget_inicial) || 0;
  const gastoTotal = calc.gasto_comprometido || calc.consumo_real || 0;
  const budgetOverrun = gastoTotal > budgetInitial;
  const budgetPercent = budgetInitial > 0 ? ((gastoTotal / budgetInitial) * 100).toFixed(1) : 0;

  const fechaFinInicial = project.fecha_fin_inicial || '—';
  const fechaFinEstimada = calc.fecha_fin_estimada || fechaFinInicial;
  const diasRetraso = calc.dias_retraso_aprobados || 0;
  const hasDelay = diasRetraso > 0;

  // Milestones
  const allTasks = project.Tareas || [];
  const milestones = allTasks.filter(t => t.es_hito);
  const completed = milestones.filter(t => t.estado === 'COMPLETADA').slice(0, 3);
  const pending = milestones.filter(t => t.estado !== 'COMPLETADA').slice(0, 3);

  const risksList = (project.Riesgos || []).slice(0, 3);
  const incidentsList = (project.Incidencias || []).slice(0, 3);
  const crList = (project.CambiosAlcance || []).slice(0, 3);
  const lessonsList = (project.LeccionesAprendidas || []).slice(0, 3);

  // Para el informe de Dirección: mostrar exclusivamente las notas de Dirección.
  // Para el PM / operativo: mostrar exclusivamente los comentarios importantes del muro ordinario.
  const commentsToInclude = isDirector 
    ? (directionComments || []) 
    : (comments || []).filter(c => c.es_importante);

  const kpisHtml = reportOptions.resumen ? `
    <div class="kpi-grid">
      <div class="kpi-box"><div class="label">${tr('reportExport.initialEndDate')}</div><div class="value">${formatDate(fechaFinInicial)}</div></div>
      <div class="kpi-box"><div class="label">${tr('reportExport.estimatedEndDate')}</div><div class="value ${hasDelay ? 'alert-red' : ''}">${formatDate(fechaFinEstimada)} ${hasDelay ? `<span style="font-size:11px;font-weight:500;">(+${diasRetraso} d)</span>` : ''}</div></div>
      <div class="kpi-box"><div class="label">${tr('reportExport.initialBudget')}</div><div class="value">${formatCurrency(budgetInitial)}</div></div>
      <div class="kpi-box"><div class="label">${tr('reportExport.committedSpend', { percent: budgetPercent })}</div><div class="value ${budgetOverrun ? 'alert-red' : 'alert-green'}">${formatCurrency(gastoTotal)} ${budgetOverrun ? `<span style="font-size:11px;">${tr('reportExport.overcostAlert')}</span>` : ''}</div></div>
    </div>` : '';

  const alcanceHtml = reportOptions.alcance ? `
    <div class="sub-section">
      <h3>${tr('reportExport.scopeTitle')}</h3>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 6px;">
        <div style="padding:10px; background:#f8f9fa; border:1px solid #e9ecef; border-radius:6px;"><strong>${tr('reportExport.why')}</strong><div style="margin-top:4px; font-size:11px;">${project.alcance_por_que || tr('reportExport.noDefined')}</div></div>
        <div style="padding:10px; background:#f8f9fa; border:1px solid #e9ecef; border-radius:6px;"><strong>${tr('reportExport.mainObjective')}</strong><div style="margin-top:4px; font-size:11px;">${project.alcance_objetivo || tr('reportExport.noDefined')}</div></div>
      </div>
    </div>` : '';

  const cierreHtml = reportOptions.cierre ? `
    <div class="sub-section">
      <h3>${tr('reportExport.closureTitle')}</h3>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 6px;">
        <div style="padding:10px; background:#f8f9fa; border:1px solid #e9ecef; border-radius:6px;"><strong>${tr('reportExport.acceptanceCriteria')}</strong><div style="margin-top:4px; font-size:11px;">${project.cierre_aceptacion || tr('reportExport.noDefined')}</div></div>
        <div style="padding:10px; background:#f8f9fa; border:1px solid #e9ecef; border-radius:6px;"><strong>${tr('reportExport.successCriteria')}</strong><div style="margin-top:4px; font-size:11px;">${project.cierre_exito || tr('reportExport.noDefined')}</div></div>
      </div>
    </div>` : '';

  const hitosHtml = reportOptions.hitos ? `
    <div class="sub-section">
      <h3>${tr('reportExport.milestonesTitle')}</h3>
      <table>
        <thead><tr><th>${tr('reportExport.milestoneHeader')}</th><th>${tr('reportExport.dateHeader')}</th><th>${tr('reportExport.statusHeader')}</th></tr></thead>
        <tbody>
          ${completed.length === 0 && pending.length === 0 ? `<tr><td colspan="3" style="text-align:center;color:#999;padding:8px;">${tr('reportExport.noMilestones')}</td></tr>` : ''}
          ${completed.map(m => `
            <tr>
              <td>${m.titulo_tarea}</td>
              <td>${formatDate(m.fecha_limite)}</td>
              <td><span style="display:inline-block;padding:2px 8px;border-radius:12px;font-size:10px;font-weight:600;background:#e8f5e9;color:#2e7d32;">${tr('reportExport.completedBadge')}</span></td>
            </tr>
          `).join('')}
          ${pending.map(m => `
            <tr>
              <td>${m.titulo_tarea}</td>
              <td>${formatDate(m.fecha_limite)}</td>
              <td><span style="display:inline-block;padding:2px 8px;border-radius:12px;font-size:10px;font-weight:600;background:#fff3e0;color:#e65100;">${tr('reportExport.pendingBadge')}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>` : '';

  const timelineHtml = reportOptions.timeline ? `
    <div class="sub-section">
      <h3>${tr('reportExport.timelineTitle')}</h3>
      <div style="position:relative; padding-left: 14px; border-left: 2px solid #1a1a2e; margin: 8px 0 8px 6px;">
        ${[...allTasks].sort((a,b) => new Date(a.fecha_limite) - new Date(b.fecha_limite)).slice(0, 4).map(event => `
          <div style="position:relative; margin-bottom: 8px;">
            <div style="position:absolute; left:-19px; top:3px; width:8px; height:8px; border-radius:50%; background:${event.es_hito ? '#ea580c' : '#1a1a2e'}; border: 1.5px solid #fff;"></div>
            <div style="font-weight: 600; font-size: 11px;">${event.titulo_tarea} ${event.es_hito ? `<span style="font-size:9px; background:#ffedd5; color:#c2410c; padding:1px 4px; border-radius:6px;">HITO</span>` : ''}</div>
            <div style="font-size: 10px; color: #666;">${formatDate(event.fecha_limite)} · <span style="font-weight:600; color:${event.estado === 'COMPLETADA' ? '#16a34a' : '#ea580c'};">${event.estado}</span></div>
          </div>
        `).join('')}
      </div>
    </div>` : '';

  const risksHtml = (reportOptions.riesgos && risksList.length > 0) ? `
    <div class="sub-section">
      <h3>${tr('reportExport.risksTitle')}</h3>
      <table>
        <thead><tr><th>${tr('reportExport.code')}</th><th>Riesgo</th><th>${tr('reportExport.probImpact')}</th><th>${tr('reportExport.statusHeader')}</th></tr></thead>
        <tbody>
          ${risksList.map(r => `
            <tr>
              <td><strong>${r.id_riesgo}</strong></td>
              <td>${r.titulo_riesgo}</td>
              <td>P:${r.probabilidad} | I:${r.impacto}</td>
              <td>${r.estado_riesgo}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>` : '';

  const incidentsHtml = (reportOptions.incidencias && incidentsList.length > 0) ? `
    <div class="sub-section">
      <h3>${tr('reportExport.incidentsTitle')}</h3>
      <table>
        <thead><tr><th>${tr('reportExport.code')}</th><th>Incidencia</th><th>Criticidad</th><th>${tr('reportExport.statusHeader')}</th></tr></thead>
        <tbody>
          ${incidentsList.map(i => `
            <tr>
              <td><strong>${i.id_incidencia}</strong></td>
              <td>${i.titulo}</td>
              <td><span style="color:${i.criticidad === 'ALTA' ? '#dc2626' : i.criticidad === 'MEDIA' ? '#d97706' : '#16a34a'};font-weight:600;">${i.criticidad}</span></td>
              <td>${i.estado}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>` : '';

  const crHtml = (reportOptions.cambios && crList.length > 0) ? `
    <div class="sub-section">
      <h3>${tr('reportExport.crTitle')}</h3>
      <table>
        <thead><tr><th>${tr('reportExport.crCode')}</th><th>${tr('reportExport.description')}</th><th>${tr('reportExport.costImpact')}</th><th>${tr('reportExport.timeImpact')}</th></tr></thead>
        <tbody>
          ${crList.map(c => `
            <tr>
              <td><strong>${c.id_cambio}</strong></td>
              <td>${c.descripcion_motivo}</td>
              <td>${c.impacta_importe ? formatCurrency(parseFloat(c.importe_impacto)) : '—'}</td>
              <td>${c.impacta_tiempo ? `+${c.dias_impacto}d` : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>` : '';

  const lessonsHtml = (reportOptions.lecciones && lessonsList.length > 0) ? `
    <div class="sub-section">
      <h3>${tr('reportExport.lessonsTitle')}</h3>
      <table>
        <thead><tr><th>${tr('reportExport.code')}</th><th>${tr('reportExport.category')}</th><th>${tr('reportExport.lesson')}</th><th>${tr('reportExport.recommendation')}</th></tr></thead>
        <tbody>
          ${lessonsList.map(l => `
            <tr>
              <td><strong>${l.id_leccion}</strong></td>
              <td>${l.tipo_leccion === 'BUENA_PRACTICA' ? 'Buena Práctica' : 'Error a Evitar'}</td>
              <td><strong>${l.titulo}</strong></td>
              <td>${l.recomendacion_futura || l.contexto || ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>` : '';

  const commentsSectionTitle = isDirector ? '🛡️ Notas de Dirección' : `💬 ${tr('reportExport.executiveWall')}`;

  const commentsHtml = reportOptions.resumen ? `
    <div class="sub-section">
      <h3>${commentsSectionTitle}</h3>
      ${commentsToInclude.length === 0 ? `<p style="color:#999;font-style:italic;">${isDirector ? 'No hay notas de dirección registradas.' : 'No hay comentarios importantes.'}</p>` : commentsToInclude.map(c => {
        let borderColor = isDirector ? '#007aff' : '#f59e0b';
        let bgColor = isDirector ? 'rgba(0, 122, 255, 0.05)' : '#f8f9fa';
        let tagHtml = '';

        if (isDirector) {
          if (highlightDate && c.fecha_registro) {
            const commentDate = new Date(c.fecha_registro).toISOString().split('T')[0];
            if (commentDate >= highlightDate) {
              // Posterior o igual a la fecha de corte -> AZUL
              borderColor = '#007aff';
              bgColor = 'rgba(0, 122, 255, 0.06)';
              tagHtml = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;background-color:#e8f0fe;color:#007aff;margin-left:8px;border:1px solid #b3d7ff;">POSTERIOR</span>`;
            } else {
              // Anterior a la fecha de corte -> ROJO
              borderColor = '#dc2626';
              bgColor = 'rgba(220, 38, 38, 0.05)';
              tagHtml = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;background-color:#ffebeb;color:#dc2626;margin-left:8px;border:1px solid #ffccd5;">ANTERIOR</span>`;
            }
          } else {
            tagHtml = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;background-color:#e8f0fe;color:#007aff;margin-left:8px;border:1px solid #b3d7ff;">DIRECCIÓN</span>`;
          }
        } else {
          if (highlightDate && c.fecha_registro) {
            const commentDate = new Date(c.fecha_registro).toISOString().split('T')[0];
            if (commentDate >= highlightDate) {
              tagHtml = `<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;background-color:#e8f0fe;color:#1a73e8;margin-left:8px;border:1px solid #d2e3fc;">NUEVO</span>`;
            }
          }
        }

        return `
          <div style="padding:10px; margin-bottom:8px; background:${bgColor}; border-left:4px solid ${borderColor}; border-radius:4px;">
            <div style="display:flex; justify-content:space-between; font-size:11px; color:#666; margin-bottom:4px;">
              <strong>${c.Autor?.nombre || ''} ${c.Autor?.apellidos || ''} ${tagHtml}</strong>
              <span>${formatDate(c.fecha_registro)}</span>
            </div>
            <div style="font-size:11.5px; line-height:1.4;">${c.texto_comentario}</div>
          </div>
        `;
      }).join('')}
    </div>` : '';

  return `
    <div class="project-card">
      <div class="project-card-header">
        <h2>${project.Estado?.icono || ''} ${project.nombre_proyecto}</h2>
        <span class="project-id-badge">${project.id_proyecto}</span>
      </div>
      <p style="margin-bottom:12px; color:#555; font-size:12px;"><strong>${tr('reportExport.pm')}:</strong> ${project.PM?.nombre || ''} ${project.PM?.apellidos || ''} | <strong>${tr('reportExport.partner')}:</strong> ${project.Proveedor?.nombre_razon_social || '—'}</p>
      ${kpisHtml}
      ${alcanceHtml}
      ${cierreHtml}
      ${hitosHtml}
      ${timelineHtml}
      ${risksHtml}
      ${incidentsHtml}
      ${crHtml}
      ${lessonsHtml}
      ${commentsHtml}
    </div>
  `;
};
