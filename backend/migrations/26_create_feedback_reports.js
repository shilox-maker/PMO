'use strict';
const { DataTypes, QueryTypes } = require('sequelize');

/**
 * Migration: 26_create_feedback_reports.js
 * - Crea la tabla Feedback_Reports para el buzón de incidencias y mejoras de usuarios.
 * - Incluye campos de autoría, contexto de origen, notas de resolución para administradores e índices.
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

    const hasTable = await tableExists('Feedback_Reports');
    if (!hasTable) {
      await queryInterface.createTable(getTarget('Feedback_Reports'), {
        id_feedback: {
          type: DataTypes.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false
        },
        uuid_v7: {
          type: DataTypes.UUID,
          allowNull: true
        },
        tipo: {
          type: DataTypes.STRING(50),
          allowNull: false,
          defaultValue: 'incidencia'
        },
        titulo: {
          type: DataTypes.STRING(255),
          allowNull: false
        },
        descripcion: {
          type: DataTypes.TEXT,
          allowNull: false
        },
        estado: {
          type: DataTypes.STRING(50),
          allowNull: false,
          defaultValue: 'abierto'
        },
        url_origen: {
          type: DataTypes.STRING(500),
          allowNull: true
        },
        user_agent: {
          type: DataTypes.STRING(500),
          allowNull: true
        },
        id_usuario: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: {
            model: isSqlite ? 'Usuarios' : { tableName: 'Usuarios', schema },
            key: 'id_usuario'
          }
        },
        usuario_nombre: {
          type: DataTypes.STRING(255),
          allowNull: true
        },
        usuario_email: {
          type: DataTypes.STRING(255),
          allowNull: true
        },
        id_ambito: {
          type: DataTypes.INTEGER,
          allowNull: true
        },
        nota_resolucion: {
          type: DataTypes.TEXT,
          allowNull: true
        },
        id_usuario_resolucion: {
          type: DataTypes.INTEGER,
          allowNull: true,
          references: {
            model: isSqlite ? 'Usuarios' : { tableName: 'Usuarios', schema },
            key: 'id_usuario'
          }
        },
        fecha_resolucion: {
          type: DataTypes.DATE,
          allowNull: true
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

      // Indices
      await queryInterface.addIndex(getTarget('Feedback_Reports'), ['estado'], { name: 'idx_feedback_estado' }).catch(() => {});
      await queryInterface.addIndex(getTarget('Feedback_Reports'), ['id_usuario'], { name: 'idx_feedback_id_usuario' }).catch(() => {});
      await queryInterface.addIndex(getTarget('Feedback_Reports'), ['tipo'], { name: 'idx_feedback_tipo' }).catch(() => {});
      await queryInterface.addIndex(getTarget('Feedback_Reports'), ['createdAt'], { name: 'idx_feedback_created_at' }).catch(() => {});
    }
  },

  down: async (queryInterface, Sequelize) => {
    const isSqlite = queryInterface.sequelize.options.dialect === 'sqlite';
    const schema = process.env.DB_SCHEMA || queryInterface.sequelize.options.define?.schema;
    const targetTable = isSqlite ? 'Feedback_Reports' : { tableName: 'Feedback_Reports', schema: schema || 'dbo' };

    await queryInterface.dropTable(targetTable).catch(() => {});
  }
};
