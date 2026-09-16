'use strict';
const { Op } = require('sequelize');
const { v7: uuidv7 } = require('uuid');
const sanitizeHtml = require('sanitize-html');
const { FeedbackReports, Usuarios, Ambitos } = require('../models/index');
const { asyncHandler } = require('../middlewares/errorHandler');

// Opciones de sanitización para el editor WYSIWYG
const SANITIZE_OPTIONS = {
  allowedTags: [
    'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'p', 'br',
    'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'blockquote',
    'pre', 'code', 'a', 'span', 'img', 'div'
  ],
  allowedAttributes: {
    'a': ['href', 'target', 'rel', 'style'],
    'img': ['src', 'alt', 'width', 'height', 'style', 'class'],
    'span': ['style', 'class'],
    'div': ['style', 'class'],
    'p': ['style', 'class'],
    'code': ['class'],
    'pre': ['class']
  },
  allowedSchemes: ['http', 'https', 'mailto', 'data'],
  allowedSchemesAppliedTo: ['href', 'src']
};

/**
 * GET /api/feedbacks
 * Obtiene el listado de reportes con filtros y conteos
 */
const getFeedbacks = asyncHandler(async (req, res) => {
  const { tipo, estado, solo_mios, search } = req.query;
  const where = {};

  if (tipo && ['incidencia', 'mejora'].includes(tipo.toLowerCase())) {
    where.tipo = tipo.toLowerCase();
  }

  if (estado && ['abierto', 'cerrado'].includes(estado.toLowerCase())) {
    where.estado = estado.toLowerCase();
  }

  if (solo_mios === 'true' || solo_mios === '1') {
    where.id_usuario = req.currentPmId;
  }

  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    where[Op.or] = [
      { titulo: { [Op.like]: term } },
      { descripcion: { [Op.like]: term } },
      { usuario_nombre: { [Op.like]: term } }
    ];
  }

  const [feedbacks, openCount, totalCount] = await Promise.all([
    FeedbackReports.findAll({
      where,
      include: [
        { model: Usuarios, as: 'Autor', attributes: ['id_usuario', 'nombre', 'apellidos', 'correo', 'perfil'] },
        { model: Usuarios, as: 'Resolutor', attributes: ['id_usuario', 'nombre', 'apellidos', 'correo'] },
        { model: Ambitos, as: 'Ambito', attributes: ['id_ambito', 'nombre', 'code'] }
      ],
      order: [['createdAt', 'DESC']]
    }),
    FeedbackReports.count({ where: { estado: 'abierto' } }),
    FeedbackReports.count()
  ]);

  res.json({
    feedbacks,
    total: feedbacks.length,
    totalGlobal: totalCount,
    openCount
  });
});

/**
 * GET /api/feedbacks/summary
 * Endpoint ligero para el badge de la barra lateral
 */
const getFeedbackSummary = asyncHandler(async (req, res) => {
  const [openCount, totalCount, lastItem] = await Promise.all([
    FeedbackReports.count({ where: { estado: 'abierto' } }),
    FeedbackReports.count(),
    FeedbackReports.findOne({
      attributes: ['id_feedback', 'updatedAt', 'createdAt'],
      order: [['updatedAt', 'DESC']]
    })
  ]);

  res.json({
    openCount,
    totalCount,
    lastUpdated: lastItem ? (lastItem.updatedAt || lastItem.createdAt) : null
  });
});

/**
 * POST /api/feedbacks
 * Crea un nuevo reporte de incidencia o mejora
 */
const createFeedback = asyncHandler(async (req, res) => {
  const { tipo, titulo, descripcion, url_origen } = req.body;

  if (!titulo || !titulo.trim()) {
    return res.status(400).json({ error: 'El título del reporte es obligatorio.' });
  }

  if (titulo.trim().length < 3 || titulo.trim().length > 255) {
    return res.status(400).json({ error: 'El título debe tener entre 3 y 255 caracteres.' });
  }

  if (!descripcion || !descripcion.trim()) {
    return res.status(400).json({ error: 'La descripción del reporte es obligatoria.' });
  }

  const validTypes = ['incidencia', 'mejora'];
  const reportType = (tipo && validTypes.includes(tipo.toLowerCase())) ? tipo.toLowerCase() : 'incidencia';

  const cleanDescription = sanitizeHtml(descripcion, SANITIZE_OPTIONS);

  const currentUser = req.currentUser;
  const usuarioNombre = currentUser ? `${currentUser.nombre || ''} ${currentUser.apellidos || ''}`.trim() : null;
  const usuarioEmail = currentUser ? currentUser.correo : null;

  const currentAmbitoId = (req.currentAmbitoId && req.currentAmbitoId !== 'ALL' && !isNaN(req.currentAmbitoId))
    ? Number(req.currentAmbitoId)
    : null;

  const created = await FeedbackReports.create({
    uuid_v7: uuidv7(),
    tipo: reportType,
    titulo: titulo.trim(),
    descripcion: cleanDescription,
    estado: 'abierto',
    url_origen: url_origen || req.headers['referer'] || null,
    user_agent: (req.headers['user-agent'] || '').substring(0, 500),
    id_usuario: req.currentPmId,
    usuario_nombre: usuarioNombre,
    usuario_email: usuarioEmail,
    id_ambito: currentAmbitoId
  });

  const fullReport = await FeedbackReports.findByPk(created.id_feedback, {
    include: [
      { model: Usuarios, as: 'Autor', attributes: ['id_usuario', 'nombre', 'apellidos', 'correo', 'perfil'] },
      { model: Ambitos, as: 'Ambito', attributes: ['id_ambito', 'nombre', 'code'] }
    ]
  });

  res.status(201).json(fullReport);
});

/**
 * PATCH /api/feedbacks/:id/status
 * Actualiza el estado y nota de resolución (Restringido a Administradores / Dirección General)
 */
const updateFeedbackStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { estado, nota_resolucion } = req.body;

  const user = req.currentUser;
  const isAdminOrDirectorGen = user && ['ADMINISTRADOR', 'DIRECTOR_GENERAL'].includes(user.perfil);

  if (!isAdminOrDirectorGen) {
    return res.status(403).json({ error: 'Solo los administradores pueden cambiar el estado y la resolución del reporte.' });
  }

  if (!estado || !['abierto', 'cerrado'].includes(estado.toLowerCase())) {
    return res.status(400).json({ error: 'El estado debe ser "abierto" o "cerrado".' });
  }

  const feedback = await FeedbackReports.findByPk(id);
  if (!feedback) {
    return res.status(404).json({ error: 'Reporte de feedback no encontrado.' });
  }

  const newEstado = estado.toLowerCase();
  feedback.estado = newEstado;

  if (nota_resolucion !== undefined) {
    feedback.nota_resolucion = nota_resolucion ? sanitizeHtml(nota_resolucion, SANITIZE_OPTIONS) : null;
  }

  if (newEstado === 'cerrado') {
    feedback.id_usuario_resolucion = req.currentPmId;
    feedback.fecha_resolucion = new Date();
  } else {
    // Si se reabre, conservamos nota previa o la limpiamos si se envía vacío
    if (nota_resolucion === '') {
      feedback.nota_resolucion = null;
    }
  }

  await feedback.save();

  const updated = await FeedbackReports.findByPk(id, {
    include: [
      { model: Usuarios, as: 'Autor', attributes: ['id_usuario', 'nombre', 'apellidos', 'correo', 'perfil'] },
      { model: Usuarios, as: 'Resolutor', attributes: ['id_usuario', 'nombre', 'apellidos', 'correo'] },
      { model: Ambitos, as: 'Ambito', attributes: ['id_ambito', 'nombre', 'code'] }
    ]
  });

  res.json(updated);
});

/**
 * DELETE /api/feedbacks/:id
 * Elimina un reporte (Admin o creador si sigue abierto)
 */
const deleteFeedback = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const feedback = await FeedbackReports.findByPk(id);

  if (!feedback) {
    return res.status(404).json({ error: 'Reporte no encontrado.' });
  }

  const user = req.currentUser;
  const isAdmin = user && ['ADMINISTRADOR', 'DIRECTOR_GENERAL'].includes(user.perfil);
  const isOwner = feedback.id_usuario === req.currentPmId;

  if (!isAdmin && (!isOwner || feedback.estado !== 'abierto')) {
    return res.status(403).json({ error: 'No tienes permisos para eliminar este reporte.' });
  }

  await feedback.destroy();
  res.json({ success: true, message: 'Reporte eliminado correctamente.' });
});

module.exports = {
  getFeedbacks,
  getFeedbackSummary,
  createFeedback,
  updateFeedbackStatus,
  deleteFeedback
};
