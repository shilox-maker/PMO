// Auxiliar: Calcula si un plan de comunicación tiene ejecución pendiente en los próximos N días
function isPlanPendingInWindow(plan, logs, startDate, endDate) {
  const periodicity = (plan.periodicidad || '').toLowerCase();
  let nextDate = null;
  const today = new Date(startDate);
  today.setHours(0, 0, 0, 0);

  if (periodicity.includes('semanal')) {
    const targetDay = Number(plan.dia_semana) || 1; // 1: Lunes ... 7: Domingo
    const currentDay = today.getDay() === 0 ? 7 : today.getDay();
    let diff = targetDay - currentDay;
    if (diff < 0) diff += 7;
    nextDate = new Date(today);
    nextDate.setDate(today.getDate() + diff);
  } else if (periodicity.includes('mensual')) {
    const targetDay = Number(plan.dia_mes) || 1;
    nextDate = new Date(today.getFullYear(), today.getMonth(), targetDay);
    if (nextDate < today) {
      nextDate = new Date(today.getFullYear(), today.getMonth() + 1, targetDay);
    }
  } else {
    nextDate = new Date(today);
  }

  if (!nextDate || nextDate > endDate) return null;

  // Inicio del ciclo para la próxima fecha
  const cycleStart = new Date(nextDate);
  if (periodicity.includes('semanal')) {
    cycleStart.setDate(nextDate.getDate() - 6);
  } else if (periodicity.includes('mensual')) {
    cycleStart.setDate(1);
  }
  cycleStart.setHours(0, 0, 0, 0);

  // Verificar si ya se envió un informe para el ciclo actual
  const hasRecentLog = logs.some(log => {
    if (log.id_plan_comunicacion !== plan.id) return false;
    const logDate = new Date(log.fecha_envio || log.createdAt);
    return logDate >= cycleStart && logDate <= nextDate;
  });

  return hasRecentLog ? null : nextDate;
}

// Filtra riesgos activos cuya próxima revisión está vencida o cae dentro de la ventana de días
function filterPendingRisks(risks, endDate) {
  return risks.filter(r => {
    if (!r.fecha_proxima_revision) return false;
    return new Date(r.fecha_proxima_revision) <= endDate;
  });
}

module.exports = { isPlanPendingInWindow, filterPendingRisks };
