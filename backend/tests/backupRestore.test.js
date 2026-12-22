const fs = require('fs');
const os = require('os');
const path = require('path');
const { sequelize, Sedes } = require('../models/index');
const { assertRestorableNames } = require('../utils/backup-helpers');
const { restoreData, getTableNames } = require('../utils/backup');

describe('IDEA-92: validación de identificadores en restoreData', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmo-backup-test-'));
  const writeBackup = (name, tables) => {
    const file = path.join(tmpDir, name);
    fs.writeFileSync(file, JSON.stringify({ timestamp: new Date().toISOString(), tables }), 'utf-8');
    return file;
  };

  beforeAll(async () => {
    await sequelize.sync();
  });

  afterAll(async () => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    await sequelize.close();
  });

  describe('assertRestorableNames (unitario)', () => {
    it('acepta tablas existentes y columnas seguras', () => {
      expect(() => assertRestorableNames(
        { Sedes: [{ id_sede: 1, nombre: 'X', orden_1: 0 }], Usuarios: [] },
        ['Sedes', 'Usuarios']
      )).not.toThrow();
    });

    it('rechaza una tabla que no existe en la BD', () => {
      expect(() => assertRestorableNames(
        { 'Sedes]; DROP TABLE Usuarios;--': [] },
        ['Sedes', 'Usuarios']
      )).toThrow(/no existe en la base de datos/);
    });

    it('rechaza columnas con caracteres fuera de [A-Za-z0-9_]', () => {
      expect(() => assertRestorableNames(
        { Sedes: [{ 'nombre]) VALUES (1); DROP TABLE Usuarios;--': 'x' }] },
        ['Sedes']
      )).toThrow(/nombre de columna no permitido/);
    });
  });

  describe('restoreData (integración)', () => {
    it('rechaza un backup con nombre de tabla malicioso sin alterar la BD', async () => {
      const before = await Sedes.count();
      const file = writeBackup('malicious_table.json', {
        'Sedes]; DELETE FROM Sedes;--': [{ id_sede: 1 }]
      });

      await expect(restoreData(file)).rejects.toThrow(/no existe en la base de datos/);
      expect(await Sedes.count()).toBe(before);
    });

    it('rechaza un backup con nombre de columna malicioso sin alterar la BD', async () => {
      const before = await Sedes.count();
      const file = writeBackup('malicious_column.json', {
        Sedes: [{ 'id_sede]) VALUES (1); DELETE FROM Sedes;--': 1 }]
      });

      await expect(restoreData(file)).rejects.toThrow(/nombre de columna no permitido/);
      expect(await Sedes.count()).toBe(before);
    });

    it('getTableNames devuelve la whitelist real que incluye Sedes', async () => {
      const tables = await getTableNames();
      expect(tables).toContain('Sedes');
    });
  });
});
