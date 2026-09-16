const request = require('supertest');
const app = require('../server');
const { sequelize, Usuarios, Ambitos, UsuarioAmbitos, FeedbackReports } = require('../models');
const bcrypt = require('bcryptjs');

let pmToken = '';
let adminToken = '';
let pmUserId;
let adminUserId;

beforeAll(async () => {
  process.env.AZURE_MOCK = 'true';
  process.env.JWT_SECRET = 'test_secret';

  await sequelize.sync({ force: true });

  await Ambitos.create({
    id_ambito: 1,
    nombre: 'IT Corporate',
    code: 'IT_CORP',
    descripcion: 'Ámbito IT',
    activo: true
  });

  const hash = await bcrypt.hash('Password123!', 10);

  // 1. PM User
  const pmUser = await Usuarios.create({
    nombre: 'Pedro',
    apellidos: 'PM',
    correo: 'pm_feedback@dacsa.com',
    password: hash,
    perfil: 'PM',
    activo: true,
    metodo_acceso: 'PASSWORD'
  });
  pmUserId = pmUser.id_usuario;
  await UsuarioAmbitos.create({ id_usuario: pmUserId, id_ambito: 1, rol_ambito: 'MEMBER' });

  // 2. Admin User
  const admUser = await Usuarios.create({
    nombre: 'Andres',
    apellidos: 'Admin',
    correo: 'admin_feedback@dacsa.com',
    password: hash,
    perfil: 'ADMINISTRADOR',
    activo: true,
    metodo_acceso: 'PASSWORD'
  });
  adminUserId = admUser.id_usuario;
  await UsuarioAmbitos.create({ id_usuario: adminUserId, id_ambito: 1, rol_ambito: 'LEADER' });

  // Login PM
  const resPm = await request(app)
    .post('/api/login')
    .send({ correo: 'pm_feedback@dacsa.com', password: 'Password123!' });
  pmToken = resPm.body.token;

  // Login Admin
  const resAdm = await request(app)
    .post('/api/login')
    .send({ correo: 'admin_feedback@dacsa.com', password: 'Password123!' });
  adminToken = resAdm.body.token;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Feedback Reports & User Issues API', () => {
  let createdFeedbackId;

  test('POST /api/feedbacks - Debería crear una incidencia y sanitizar HTML malicioso', async () => {
    const payload = {
      tipo: 'incidencia',
      titulo: 'Error al exportar tabla a Excel',
      descripcion: '<p>Al hacer clic en exportar se queda congelado.<script>alert("xss")</script><img src="data:image/png;base64,iVBORw0KGgo=" alt="captura" /></p>',
      url_origen: '/proyectos'
    };

    const res = await request(app)
      .post('/api/feedbacks')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.id_feedback).toBeDefined();
    expect(res.body.titulo).toBe('Error al exportar tabla a Excel');
    expect(res.body.tipo).toBe('incidencia');
    expect(res.body.estado).toBe('abierto');
    expect(res.body.descripcion).not.toContain('<script>');
    expect(res.body.descripcion).toContain('data:image/png;base64');
    expect(res.body.id_usuario).toBe(pmUserId);
    expect(res.body.Autor).toBeDefined();

    createdFeedbackId = res.body.id_feedback;
  });

  test('POST /api/feedbacks - Debería rechazar reporte sin título o descripción', async () => {
    const res = await request(app)
      .post('/api/feedbacks')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1')
      .send({ tipo: 'mejora', titulo: '', descripcion: '' });

    expect(res.status).toBe(400);
  });

  test('POST /api/feedbacks - Debería crear una propuesta de mejora', async () => {
    const payload = {
      tipo: 'mejora',
      titulo: 'Añadir vista compacta en el timeline',
      descripcion: '<p>Sería muy útil tener un zoom out semestral para directores.</p>',
      url_origen: '/timeline'
    };

    const res = await request(app)
      .post('/api/feedbacks')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.tipo).toBe('mejora');
  });

  test('GET /api/feedbacks - Debería listar todos los reportes y soportar filtros', async () => {
    const res = await request(app)
      .get('/api/feedbacks')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1');

    expect(res.status).toBe(200);
    expect(res.body.feedbacks).toBeDefined();
    expect(res.body.total).toBe(2);
    expect(res.body.openCount).toBe(2);

    // Filtro por tipo
    const resMejora = await request(app)
      .get('/api/feedbacks?tipo=mejora')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1');

    expect(resMejora.body.total).toBe(1);
    expect(resMejora.body.feedbacks[0].tipo).toBe('mejora');

    // Filtro por búsqueda
    const resSearch = await request(app)
      .get('/api/feedbacks?search=timeline')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1');

    expect(resSearch.body.total).toBe(1);
  });

  test('GET /api/feedbacks/summary - Debería retornar conteo ligero para el badge', async () => {
    const res = await request(app)
      .get('/api/feedbacks/summary')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1');

    expect(res.status).toBe(200);
    expect(res.body.openCount).toBe(2);
    expect(res.body.totalCount).toBe(2);
  });

  test('PATCH /api/feedbacks/:id/status - PM no debería tener permiso para cambiar estado', async () => {
    const res = await request(app)
      .patch(`/api/feedbacks/${createdFeedbackId}/status`)
      .set('Authorization', `Bearer ${pmToken}`)
      .set('x-ambito-id', '1')
      .send({ estado: 'cerrado', nota_resolucion: 'Resuelto por PM' });

    expect(res.status).toBe(403);
  });

  test('PATCH /api/feedbacks/:id/status - Admin debería poder cerrar reporte con nota de resolución', async () => {
    const res = await request(app)
      .patch(`/api/feedbacks/${createdFeedbackId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('x-ambito-id', '1')
      .send({ estado: 'cerrado', nota_resolucion: 'Corregido en la versión v4.3.1.' });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('cerrado');
    expect(res.body.nota_resolucion).toContain('Corregido en la versión v4.3.1.');
    expect(res.body.id_usuario_resolucion).toBe(adminUserId);
    expect(res.body.fecha_resolucion).toBeDefined();
    expect(res.body.Resolutor).toBeDefined();
    expect(res.body.Resolutor.nombre).toBe('Andres');
  });

  test('DELETE /api/feedbacks/:id - Admin puede eliminar reporte', async () => {
    const res = await request(app)
      .delete(`/api/feedbacks/${createdFeedbackId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('x-ambito-id', '1');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
