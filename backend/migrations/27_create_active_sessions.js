'use strict';
const { DataTypes, QueryTypes } = require('sequelize');

/**
 * Migration: 27_create_active_sessions.js
 * - Crea la tabla Active_Sessions para el monitoreo de usuarios conectados en tiempo real.
 * - Registra identificadores de sesión, usuario, IP, User-Agent, dispositivo, última ruta, ámbito y marcas de tiempo.
 */

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const dialect = queryInterface.sequelize.options.dialect;
    const isSqlite = dialect === 'sqlite';
    const schema = process.env.DB_SCHEMA || queryInterface.sequelize.options.define?.schema || 'dbo';

    const getTarget = (tableName) => isSqlite ? tableName : { tableName, schema };

    const tableExists = async (tableName) => {
      if (isSqlite) {
        const res = await queryInterface.sequelize.query(
          `SELECT name FROM sqlite_master WHERE type='table' AND name = :tableName`,
          { replacements: { tableName }, type: QueryTypes.SELECT }
        );
        return res && res.length > 0;
      }
      const res = await queryInterface.sequelize.query(
        `SELECT 1 FROM sys.tables t INNER JOIN sys.schemas s ON t.schema_id = s.schema_id WHERE s.name = :schema AND t.name = :tableName`,
        { replacements: { schema, tableName }, type: QueryTypes.SELECT }
      );
      return res && res.length > 0;
    };

    const hasTable = await tableExists('Active_Sessions');
    if (!hasTable) {
      await queryInterface.createTable(getTarget('Active_Sessions'), {
        id_sesion: {
          type: DataTypes.UUID,
          primaryKey: true,
          allowNull: false
        },
        id_usuario: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: {
            model: isSqlite ? 'Usuarios' : { tableName: 'Usuarios', schema },
            key: 'id_usuario'
          },
          onDelete: 'CASCADE'
        },
        ip_address: {
          type: DataTypes.STRING(100),
          allowNull: true
        },
        user_agent: {
          type: DataTypes.STRING(500),
          allowNull: true
        },
        dispositivo: {
          type: DataTypes.STRING(100),
          allowNull: true
        },
        ultima_ruta: {
          type: DataTypes.STRING(255),
          allowNull: true
        },
        id_ambito: {
          type: DataTypes.INTEGER,
          allowNull: true,
          references: {
            model: isSqlite ? 'Ambitos' : { tableName: 'Ambitos', schema },
            key: 'id_ambito'
          },
          onDelete: 'SET NULL'
        },
        primera_conexion: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        ultimo_acceso: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        createdAt: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        updatedAt: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        }
      });

      // Índices para optimizar búsquedas por actividad y usuario
      await queryInterface.addIndex(getTarget('Active_Sessions'), ['ultimo_acceso'], { name: 'idx_active_sessions_ultimo_acceso' }).catch(() => {});
      await queryInterface.addIndex(getTarget('Active_Sessions'), ['id_usuario'], { name: 'idx_active_sessions_id_usuario' }).catch(() => {});
      await queryInterface.addIndex(getTarget('Active_Sessions'), ['id_ambito'], { name: 'idx_active_sessions_id_ambito' }).catch(() => {});
    }
  },

  down: async (queryInterface, Sequelize) => {
    const isSqlite = queryInterface.sequelize.options.dialect === 'sqlite';
    const schema = process.env.DB_SCHEMA || queryInterface.sequelize.options.define?.schema;
    const targetTable = isSqlite ? 'Active_Sessions' : { tableName: 'Active_Sessions', schema: schema || 'dbo' };

    await queryInterface.dropTable(targetTable).catch(() => {});
  }
};
