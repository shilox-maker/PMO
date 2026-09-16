const request = require('supertest');
const app = require('../server');
const { 
  sequelize, Usuarios, Ambitos, UsuarioAmbitos, Proyectos, EstadosProyecto, 
  Sedes, Proveedores, ContactosProveedor, Workflows, WorkflowEstados, ComentariosDireccionProyecto
} = require('../models');
const bcrypt = require('bcryptjs');

let adminToken = '';
let dirGeneralToken = '';
let dirScopedToken = '';
let pmToken = '';

let adminUser = null;
let dirGeneralUser = null;
let dirScopedUser = null;
let pmUser = null;

beforeAll(async () => {
  process.env.AZURE_MOCK = 'true';
  process.env.JWT_SECRET = 'test_secret';

  await sequelize.sync({ force: true });

  // 1. Crear Ámbitos
  await Ambitos.create({
    id_ambito: 1,
    nombre: 'IT Corporate',
    code: 'IT_CORP',
    descripcion: 'Ámbito IT',
    activo: true
  });

  await Ambitos.create({
    id_ambito: 2,
    nombre: 'Operaciones',
    code: 'OPERACIONES',
    descripcion: 'Ámbito Operaciones',
    activo: true
  });

  await Ambitos.create({
    id_ambito: 3,
    nombre: 'Finanzas',
    code: 'FINANZAS',
    descripcion: 'Ámbito Finanzas',
    activo: true
  });

  // 2. Crear Usuarios con sus Perfiles
  const hash = await bcrypt.hash('Password123!', 10);

  adminUser = await Usuarios.create({
    nombre: 'Admin',
    apellidos: 'Sistema',
    correo: 'admin@dacsa.com',
    password: hash,
    perfil: 'ADMINISTRADOR',
    activo: true,
    metodo_acceso: 'PASSWORD'
  });

  dirGeneralUser = await Usuarios.create({
    nombre: 'Director',
    apellidos: 'General',
    correo: 'dirgeneral@dacsa.com',
    password: hash,
    perfil: 'DIRECTOR_GENERAL',
    activo: true,
    metodo_acceso: 'PASSWORD'
  });

  dirScopedUser = await Usuarios.create({
    nombre: 'Directora',
    apellidos: 'IT',
    correo: 'directora.it@dacsa.com',
    password: hash,
    perfil: 'DIRECTOR',
    activo: true,
    metodo_acceso: 'PASSWORD'
  });
  // La directora IT sólo tiene asignado el Ámbito 1 (IT)
  await UsuarioAmbitos.create({ id_usuario: dirScopedUser.id_usuario, id_ambito: 1, rol_ambito: 'LEADER' });

  pmUser = await Usuarios.create({
    nombre: 'PM',
    apellidos: 'Operaciones',
    correo: 'pm.ops@dacsa.com',
    password: hash,
    perfil: 'PM',
    activo: true,
    metodo_acceso: 'PASSWORD'
  });
  await UsuarioAmbitos.create({ id_usuario: pmUser.id_usuario, id_ambito: 2, rol_ambito: 'MEMBER' });

  // 3. Entidades auxiliares
  await Sedes.create({ id_sede: 1, nombre_sede: 'Sede Central' });
  await Proveedores.create({ id_proveedor: 1, nombre_razon_social: 'Proveedor IT' });
  await ContactosProveedor.create({ id_proveedor: 1, nombre: 'Sponsor', apellidos: 'PMO', puesto: 'Director', telefono: '123456789', email: 'sponsor@dacsa.com' });
  await EstadosProyecto.create({ id_estado: 1, nombre_estado: 'En Progreso', icono: '🚀', orden: 1, proyecto_cerrado: false });
  const wf = await Workflows.create({ id: 1, nombre: 'Flujo Estándar', is_default: true, activo: true });
  await WorkflowEstados.create({ id_workflow: wf.id, id_estado: 1, orden: 1 });

  // 4. Proyectos en diferentes ámbitos
  await Proyectos.create({
    id_proyecto: 'PRJ-2026-IT1',
    nombre_proyecto: 'Proyecto IT Core',
    descripcion: 'Proyecto en Ámbito 1 IT',
    id_estado: 1,
    id_workflow: 1,
    id_pm: adminUser.id_usuario,
    id_proveedor: 1,
    id_sede: 1,
    id_ambito: 1,
    budget_inicial: 25000,
    fecha_inicio: '2026-01-01'
  });

  await Proyectos.create({
    id_proyecto: 'PRJ-2026-OPS1',
    nombre_proyecto: 'Proyecto Logística y Fábrica',
    descripcion: 'Proyecto en Ámbito 2 Operaciones',
    id_estado: 1,
    id_workflow: 1,
    id_pm: pmUser.id_usuario,
    id_proveedor: 1,
    id_sede: 1,
    id_ambito: 2,
    budget_inicial: 50000,
    fecha_inicio: '2026-02-01'
  });

  // Login de cada usuario para obtener JWT
  const loginAdmin = await request(app).post('/api/login').send({ correo: 'admin@dacsa.com', password: 'Password123!' });
  adminToken = loginAdmin.body.token;

  const loginDirGen = await request(app).post('/api/login').send({ correo: 'dirgeneral@dacsa.com', password: 'Password123!' });
  dirGeneralToken = loginDirGen.body.token;

  const loginDirScoped = await request(app).post('/api/login').send({ correo: 'directora.it@dacsa.com', password: 'Password123!' });
  dirScopedToken = loginDirScoped.body.token;

  const loginPm = await request(app).post('/api/login').send({ correo: 'pm.ops@dacsa.com', password: 'Password123!' });
  pmToken = loginPm.body.token;
});

afterAll(async () => {
  await sequelize.close();
});

describe('DIRECTOR_GENERAL vs DIRECTOR Scope Security Suite', () => {

  describe('1. Comportamiento y Privilegios de DIRECTOR_GENERAL (Alcance Global)', () => {
    test('1.1. DIRECTOR_GENERAL recibe todos los ámbitos activos y canSelectAll=true en /api/ambitos', async () => {
      const res = await request(app)
        .get('/api/ambitos')
        .set('Authorization', `Bearer ${dirGeneralToken}`)
        .set('X-Ambito-Id', '1');

      expect(res.statusCode).toBe(200);
      expect(res.body.canSelectAll).toBe(true);
      expect(res.body.ambitos.length).toBe(3); // IT, Operaciones, Finanzas
    });

    test('1.2. DIRECTOR_GENERAL puede acceder a Vista Global ("ALL") y ver todos los proyectos de la compañía', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${dirGeneralToken}`)
        .set('X-Ambito-Id', 'ALL');

      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
      const prjIds = res.body.map(p => p.id_proyecto);
      expect(prjIds).toContain('PRJ-2026-IT1');
      expect(prjIds).toContain('PRJ-2026-OPS1');
    });

    test('1.3. DIRECTOR_GENERAL puede conmutar a cualquier ámbito específico (ej: Ámbito 2 Operaciones)', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${dirGeneralToken}`)
        .set('X-Ambito-Id', '2');

      expect(res.statusCode).toBe(200);
      expect(res.body.length).toBe(1);
      expect(res.body[0].id_proyecto).toBe('PRJ-2026-OPS1');
    });

    test('1.4. DIRECTOR_GENERAL puede publicar comentarios de dirección en cualquier proyecto', async () => {
      const res = await request(app)
        .post('/api/direction-comments')
        .set('Authorization', `Bearer ${dirGeneralToken}`)
        .set('X-Ambito-Id', '2')
        .send({
          id_proyecto: 'PRJ-2026-OPS1',
          texto_comentario: '<p>Aprobación estratégica de Dirección General</p>',
          es_importante: true
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.texto_comentario).toContain('Aprobación estratégica de Dirección General');
    });
  });

  describe('2. Comportamiento y Aislamiento de DIRECTOR (Departamental / Ámbito)', () => {
    test('2.1. DIRECTOR departamental solo recibe sus ámbitos asignados y canSelectAll=false en /api/ambitos', async () => {
      const res = await request(app)
        .get('/api/ambitos')
        .set('Authorization', `Bearer ${dirScopedToken}`)
        .set('X-Ambito-Id', '1');

      expect(res.statusCode).toBe(200);
      expect(res.body.canSelectAll).toBe(false);
      expect(res.body.ambitos.length).toBe(1);
      expect(res.body.ambitos[0].id_ambito).toBe(1);
    });

    test('2.2. DIRECTOR departamental recibe 403 Forbidden al intentar acceder a Vista Global ("ALL")', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${dirScopedToken}`)
        .set('X-Ambito-Id', 'ALL');

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toMatch(/Acceso denegado.*vista global/i);
    });

    test('2.3. DIRECTOR departamental recibe 403 Forbidden al intentar acceder a un ámbito ajeno (Ámbito 2 Operaciones)', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${dirScopedToken}`)
        .set('X-Ambito-Id', '2');

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toMatch(/Acceso denegado.*este ámbito/i);
    });

    test('2.4. DIRECTOR departamental puede acceder con éxito a su propio ámbito asignado (Ámbito 1 IT)', async () => {
      const res = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${dirScopedToken}`)
        .set('X-Ambito-Id', '1');

      expect(res.statusCode).toBe(200);
      expect(res.body.length).toBe(1);
      expect(res.body[0].id_proyecto).toBe('PRJ-2026-IT1');
    });

    test('2.5. DIRECTOR departamental puede publicar comentarios de dirección en proyectos de su ámbito', async () => {
      const res = await request(app)
        .post('/api/direction-comments')
        .set('Authorization', `Bearer ${dirScopedToken}`)
        .set('X-Ambito-Id', '1')
        .send({
          id_proyecto: 'PRJ-2026-IT1',
          texto_comentario: '<p>Directrices de arquitectura IT por Directora Departamental</p>',
          es_importante: true
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.texto_comentario).toContain('Directrices de arquitectura IT');
    });

    test('2.6. DIRECTOR departamental no puede crear proyectos en ámbitos ajenos (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${dirScopedToken}`)
        .set('X-Ambito-Id', '1')
        .send({
          id_proyecto: 'PRJ-2026-002',
          nombre_proyecto: 'Intrusión en Operaciones',
          descripcion: 'Intento de crear en ámbito ajeno',
          id_ambito: 2, // Operaciones
          id_pm: dirScopedUser.id_usuario,
          id_sede: 1,
          fecha_inicio: '2026-03-01'
        });

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toMatch(/No tienes permisos para crear proyectos en este ámbito/i);
    });
  });

  describe('3. Administración de Usuarios: Validación de Perfiles y Ámbitos', () => {
    test('3.1. Admin puede crear un usuario con perfil DIRECTOR_GENERAL', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Elena',
          apellidos: 'Directora Corporativa',
          correo: 'elena.dg@dacsa.com',
          password: 'Password123!',
          perfil: 'DIRECTOR_GENERAL',
          metodo_acceso: 'PASSWORD'
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.perfil).toBe('DIRECTOR_GENERAL');
    });

    test('3.2. Crear usuario DIRECTOR con array vacío de ámbitos devuelve 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Carlos',
          apellidos: 'Director Huérfano',
          correo: 'carlos.dir@dacsa.com',
          password: 'Password123!',
          perfil: 'DIRECTOR',
          ambitos: []
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toMatch(/debe tener al menos un ámbito asociado/i);
    });

    test('3.3. Crear usuario con perfil inválido devuelve 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          nombre: 'Infiltrado',
          apellidos: 'Hacker',
          correo: 'infiltrado@dacsa.com',
          password: 'Password123!',
          perfil: 'SUPER_ADMIN_INEXISTENTE'
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toMatch(/Perfil de usuario no válido/i);
    });
  });

});
