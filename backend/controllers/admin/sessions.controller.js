'use strict';
const sessionTracker = require('../../services/sessionTracker.service');
const { handleErr } = require('../../utils/helpers');

const getActiveSessions = async (req, res) => {
  try {
    const minutes = req.query.minutes ? parseInt(req.query.minutes, 10) : 30;
    const data = await sessionTracker.getActiveSessions(isNaN(minutes) ? 30 : minutes);
    return res.json(data);
  } catch (error) {
    return handleErr(res, error, 500);
  }
};

const closeSession = async (req, res) => {
  try {
    const { id_sesion } = req.params;
    if (!id_sesion) {
      return res.status(400).json({ error: 'ID de sesión requerido.' });
    }
    const success = await sessionTracker.removeSession(id_sesion);
    if (!success) {
      return res.status(404).json({ error: 'Sesión no encontrada o ya cerrada.' });
    }
    return res.json({ message: 'Sesión finalizada correctamente.' });
  } catch (error) {
    return handleErr(res, error, 500);
  }
};

module.exports = {
  getActiveSessions,
  closeSession
};
