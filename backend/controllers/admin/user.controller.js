const crypto = require('crypto');
const { Op } = require('sequelize');
const { Usuarios, Proyectos, Ambitos, UsuarioAmbitos } = require('../../models/index');
const { hashPassword } = require('../../utils/helpers');
const { asyncHandler } = require('../../middlewares/errorHandler');

// --- USUARIOS ---
const getUsers = asyncHandler(async (req, res) => {
  const users = await Usuarios.findAll({
    include: [{ model: Ambitos, as: 'Ambitos', through: { attributes: ['rol_ambito'] } }],
    order: [['nombre', 'ASC']]
  });
  res.json(users);
});

const createUser = asyncHandler(async (req, res) => {
  const { nombre, apellidos, correo, password, perfil, activo, metodo_acceso, ambitos } = req.body;
  const accessMethod = metodo_acceso || 'PASSWORD';

  if (!nombre || !apellidos || !correo || !perfil) {
    return res.status(400).json({ error: 'Todos los campos obligatorios son requeridos.' });
  }

  const validPerfiles = ['ADMINISTRADOR', 'DIRECTOR_GENERAL', 'DIRECTOR', 'PM', 'SOLO_LECTURA'];
  if (!validPerfiles.includes(perfil)) {
    return res.status(400).json({ error: 'Perfil de usuario no válido.' });
  }

  let finalPassword = password;
  if (accessMethod === 'PASSWORD') {
    if (!password) {
      return res.status(400).json({ error: 'La contraseña es obligatoria para cuentas con acceso local.' });
    }
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+{}\[\]:;<>,.?~\\-]).{10,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ error: 'La contraseña no cumple con la política de seguridad requerida' });
    }
  } else if (accessMethod === 'ENTRA_ID') {
    finalPassword = crypto.randomBytes(16).toString('hex') + 'aA1!';
  } else {
    return res.status(400).json({ error: 'Método de acceso no válido.' });
  }

  // Asignación de Ámbitos
  let rawAmbitos = Array.isArray(ambitos) && ambitos.length > 0 ? ambitos : [1];
  if (!['ADMINISTRADOR', 'DIRECTOR_GENERAL'].includes(perfil) && Array.isArray(ambitos) && ambitos.length === 0) {
    return res.status(400).json({ error: 'Un usuario no administrador ni director general debe tener al menos un ámbito asociado.' });
  }

  const parsedIds = [...new Set(rawAmbitos.map(id => Number(id)).filter(id => !isNaN(id) && id > 0))];
  if (rawAmbitos.length > 0 && parsedIds.length !== new Set(rawAmbitos).size) {
    return res.status(400).json({ error: 'Uno o más identificadores de ámbito son inválidos.' });
  }

  if (parsedIds.length > 0) {
    const existingAmbitos = await Ambitos.findAll({
      where: { id_ambito: { [Op.in]: parsedIds } }
    });
    if (existingAmbitos.length !== parsedIds.length) {
      return res.status(400).json({ error: 'Uno o más ámbitos especificados no existen en el sistema.' });
    }
  }

  const user = await Usuarios.create({
    nombre,
    apellidos,
    correo,
    password: await hashPassword(finalPassword),
    password_salt: null,
    perfil,
    activo: activo !== undefined ? activo : true,
    metodo_acceso: accessMethod
  });

  const associations = parsedIds.map(id_ambito => ({
    id_usuario: user.id_usuario,
    id_ambito,
    rol_ambito: 'MEMBER'
  }));
  await UsuarioAmbitos.bulkCreate(associations);

  res.status(201).json(user);
});

const updateUser = asyncHandler(async (req, res) => {
  const { id_usuario } = req.params;
  const { nombre, apellidos, correo, password, perfil, activo, metodo_acceso, ambitos } = req.body;
  const user = await Usuarios.findByPk(id_usuario);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  const targetMethod = metodo_acceso !== undefined ? metodo_acceso : user.metodo_acceso;
  const targetPerfil = perfil !== undefined ? perfil : user.perfil;

  const validPerfiles = ['ADMINISTRADOR', 'DIRECTOR_GENERAL', 'DIRECTOR', 'PM', 'SOLO_LECTURA'];
  if (perfil !== undefined && !validPerfiles.includes(perfil)) {
    return res.status(400).json({ error: 'Perfil de usuario no válido.' });
  }

  if (!['ADMINISTRADOR', 'DIRECTOR_GENERAL'].includes(targetPerfil) && Array.isArray(ambitos) && ambitos.length === 0) {
    return res.status(400).json({ error: 'Un usuario no administrador ni director general debe tener al menos un ámbito asociado.' });
  }

  if (targetMethod === 'PASSWORD' && user.metodo_acceso === 'ENTRA_ID' && (!password || password.trim() === '')) {
    return res.status(400).json({ error: 'Debe especificar una contraseña al cambiar el método de acceso a Contraseña.' });
  }

  const updates = {
    nombre: nombre !== undefined ? nombre : user.nombre,
    apellidos: apellidos !== undefined ? apellidos : user.apellidos,
    correo: correo !== undefined ? correo : user.correo,
    perfil: perfil !== undefined ? perfil : user.perfil,
    activo: activo !== undefined ? activo : user.activo,
    metodo_acceso: targetMethod
  };

  if (password && password.trim() !== '') {
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+{}\[\]:;<>,.?~\\-]).{10,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ error: 'La contraseña no cumple con la política de seguridad requerida' });
    }
    updates.password_salt = null;
    updates.password = await hashPassword(password);
  }

  await user.update(updates);

  if (Array.isArray(ambitos)) {
    const parsedIds = [...new Set(ambitos.map(id => Number(id)).filter(id => !isNaN(id) && id > 0))];
    if (ambitos.length > 0 && parsedIds.length !== new Set(ambitos).size) {
      return res.status(400).json({ error: 'Uno o más identificadores de ámbito son inválidos.' });
    }

    if (parsedIds.length > 0) {
      const existingAmbitos = await Ambitos.findAll({
        where: { id_ambito: { [Op.in]: parsedIds } }
      });
      if (existingAmbitos.length !== parsedIds.length) {
        return res.status(400).json({ error: 'Uno o más ámbitos especificados no existen en el sistema.' });
      }
    }

    await UsuarioAmbitos.destroy({ where: { id_usuario } });
    const newAssociations = parsedIds.map(id_ambito => ({
      id_usuario: Number(id_usuario),
      id_ambito,
      rol_ambito: 'MEMBER'
    }));
    if (newAssociations.length > 0) {
      await UsuarioAmbitos.bulkCreate(newAssociations);
    }
  }

  res.json(user);
});

const deleteUser = asyncHandler(async (req, res) => {
  const { id_usuario } = req.params;
  const user = await Usuarios.findByPk(id_usuario);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  const count = await Proyectos.count({ where: { id_pm: id_usuario } });
  if (count > 0) {
    return res.status(400).json({ error: 'No se puede eliminar el usuario porque tiene proyectos asignados.' });
  }
  await user.destroy();
  res.json({ message: 'Usuario eliminado con éxito.' });
});

module.exports = {
  getUsers,
  createUser,
  updateUser,
  deleteUser
};
