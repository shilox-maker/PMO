const request = require('supertest');
const app = require('../server');
const { sequelize, Usuarios, Ambitos, UsuarioAmbitos, ActiveSessions } = require('../models');
const bcrypt = require('bcryptjs');
const sessionTracker = require('../services/sessionTracker.service');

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
    correo: 'pm_session@dacsa.com',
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
    correo: 'admin_session@dacsa.com',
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
    .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0')
    .send({ correo: 'pm_session@dacsa.com', password: 'Password123!' });
  pmToken = resPm.body.token;

  // Login Admin
  const resAdm = await request(app)
    .post('/api/login')
    .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0')
    .send({ correo: 'admin_session@dacsa.com', password: 'Password123!' });
  adminToken = resAdm.body.token;
});

afterAll(async () => {
  await sequelize.close();
});

describe('Active Sessions & Heartbeat API', () => {
  test('Heartbeat endpoint updates active session and returns ok', async () => {
    const res = await request(app)
      .post('/api/auth/heartbeat')
      .set('Authorization', `Bearer ${pmToken}`)
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0')
      .send({ currentRoute: '/proyectos', id_ambito: 1 });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);

    const session = await ActiveSessions.findOne({
      where: { id_usuario: pmUserId },
      order: [['ultimo_acceso', 'DESC']]
    });
    expect(session).not.toBeNull();
    expect(session.dispositivo).toContain('Windows');
    expect(session.dispositivo).toContain('Chrome');
    expect(session.ultima_ruta).toBe('/proyectos');
  });

  test('Non-admin user cannot access GET /api/admin/active-sessions (403)', async () => {
    const res = await request(app)
      .get('/api/admin/active-sessions')
      .set('Authorization', `Bearer ${pmToken}`);

    expect(res.status).toBe(403);
  });

  test('Admin user can retrieve active sessions list and metrics', async () => {
    const res = await request(app)
      .get('/api/admin/active-sessions')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total_count');
    expect(res.body).toHaveProperty('active_count');
    expect(res.body).toHaveProperty('idle_count');
    expect(Array.isArray(res.body.sessions)).toBe(true);

    const foundPm = res.body.sessions.find(s => s.id_usuario === pmUserId);
    expect(foundPm).toBeDefined();
    expect(foundPm.correo).toBe('pm_session@dacsa.com');
    expect(foundPm.perfil).toBe('PM');
    expect(foundPm.estado).toBe('active');
  });

  test('Admin can close a session via DELETE /api/admin/active-sessions/:id_sesion', async () => {
    const session = await ActiveSessions.findOne({ where: { id_usuario: pmUserId } });
    expect(session).not.toBeNull();

    const res = await request(app)
      .delete(`/api/admin/active-sessions/${session.id_sesion}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Sesión finalizada correctamente.');

    const deleted = await ActiveSessions.findByPk(session.id_sesion);
    expect(deleted).toBeNull();
  });

  test('Logout endpoint cleans up user session', async () => {
    // Re-create a session
    await sessionTracker.recordActivity(adminUserId, {
      ip: '192.168.1.50',
      headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/17.0' }
    });

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  test('User-Agent parser identifies various platforms correctly', () => {
    expect(sessionTracker.parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 Edg/128.0.0.0')).toBe('Windows · Edge');
    expect(sessionTracker.parseUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15')).toBe('macOS · Safari');
    expect(sessionTracker.parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')).toBe('iOS · Safari');
    expect(sessionTracker.parseUserAgent('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36')).toBe('Android · Chrome');
  });
});
