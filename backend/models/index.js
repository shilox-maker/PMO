const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db.config');
const { v7: uuidv7 } = require('uuid');
const { Ambitos, UsuarioAmbitos } = require('./ambitos');

// 1. Sedes Model
const Sedes = sequelize.define('Sedes', {
  id_sede: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre_sede: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
});

// 2. Proveedores Model
const Proveedores = sequelize.define('Proveedores', {
  id_proveedor: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre_razon_social: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  telefono_general: {
    type: DataTypes.STRING,
    allowNull: true
  },
  email_general: {
    type: DataTypes.STRING,
    allowNull: true
  },
  es_grupo_dacsa: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  }
});

// 3. ContactosProveedor Model
const ContactosProveedor = sequelize.define('Contactos_Proveedor', {
  id_contacto: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_proveedor: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Proveedores,
      key: 'id_proveedor'
    },
    onDelete: 'CASCADE'
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false
  },
  apellidos: {
    type: DataTypes.STRING,
    allowNull: false
  },
  puesto: {
    type: DataTypes.STRING,
    allowNull: false
  },
  telefono: {
    type: DataTypes.STRING,
    allowNull: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false
  }
}, {
  indexes: [
    { name: 'idx_contactos_prov_id_proveedor', fields: ['id_proveedor'] }
  ]
});

// 4. Usuarios Model (Internal staff PMs - supports profile switcher & future Entra ID)
const Usuarios = sequelize.define('Usuarios', {
  id_usuario: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false
  },
  apellidos: {
    type: DataTypes.STRING,
    allowNull: false
  },
  correo: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false
  },
  password_salt: {
    type: DataTypes.STRING,
    allowNull: true
  },
  perfil: {
    type: DataTypes.ENUM('ADMINISTRADOR', 'DIRECTOR_GENERAL', 'DIRECTOR', 'PM', 'SOLO_LECTURA'),
    allowNull: false,
    defaultValue: 'PM'
  },
  activo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  },
  metodo_acceso: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'PASSWORD',
    validate: {
      isIn: [['PASSWORD', 'ENTRA_ID']]
    }
  },
  idioma: {
    type: DataTypes.STRING(5),
    allowNull: false,
    defaultValue: 'es'
  }
}, {
  defaultScope: {
    attributes: { exclude: ['password', 'password_salt'] }
  },
  scopes: {
    withPassword: {
      attributes: {}
    }
  }
});

// 4.5 EstadosProyecto Model (Centraliza los estados del workflow del portfolio)
const EstadosProyecto = sequelize.define('Estados_Proyecto', {
  id_estado: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre_estado: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  pasos: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  icono: {
    type: DataTypes.STRING,
    allowNull: true
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  proyecto_cerrado: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  macro_etapa: {
    type: DataTypes.ENUM('INICIATIVA', 'PLANIFICACION', 'EJECUCION', 'PAUSA', 'CIERRE'),
    allowNull: false,
    defaultValue: 'EJECUCION'
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
}, {
  timestamps: false
});

// 4.5.1 EstadoTareasPlantilla Model (Tareas preconfiguradas asociadas a un estado)
const EstadoTareasPlantilla = sequelize.define('Estado_Tareas_Plantilla', {

  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_estado: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: EstadosProyecto,
      key: 'id_estado'
    },
    onDelete: 'CASCADE'
  },
  nombre_tarea: {
    type: DataTypes.STRING,
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  es_hito: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  }
}, {
  timestamps: false
});

EstadosProyecto.hasMany(EstadoTareasPlantilla, { foreignKey: 'id_estado', as: 'TareasPlantilla', onDelete: 'CASCADE' });
EstadoTareasPlantilla.belongsTo(EstadosProyecto, { foreignKey: 'id_estado', as: 'Estado' });

// 4.5.2 Workflows Model (Agrupa y ordena estados de proyecto)
const Workflows = sequelize.define('Workflows', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  activo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  },
  is_default: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  id_ambito: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Ambitos,
      key: 'id_ambito'
    }
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
}, {
  timestamps: true
});

// 4.5.3 Workflow_Estados Model (Relación M:N entre Workflows y EstadosProyecto con orden)
const WorkflowEstados = sequelize.define('Workflow_Estados', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_workflow: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Workflows,
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  id_estado: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: EstadosProyecto,
      key: 'id_estado'
    },
    onDelete: 'CASCADE'
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  }
}, {
  tableName: 'Workflow_Estados',
  timestamps: false
});

// Workflows <-> EstadosProyecto associations
Workflows.belongsToMany(EstadosProyecto, { through: WorkflowEstados, foreignKey: 'id_workflow', otherKey: 'id_estado', as: 'Estados' });
EstadosProyecto.belongsToMany(Workflows, { through: WorkflowEstados, foreignKey: 'id_estado', otherKey: 'id_workflow', as: 'Workflows' });

Workflows.hasMany(WorkflowEstados, { foreignKey: 'id_workflow', as: 'WorkflowEstados', onDelete: 'CASCADE' });
WorkflowEstados.belongsTo(Workflows, { foreignKey: 'id_workflow', as: 'Workflow' });

EstadosProyecto.hasMany(WorkflowEstados, { foreignKey: 'id_estado', as: 'WorkflowEstados', onDelete: 'CASCADE' });
WorkflowEstados.belongsTo(EstadosProyecto, { foreignKey: 'id_estado', as: 'Estado' });

// 4.6 Portfolios Model
const Portfolios = sequelize.define('Portfolios', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_ambito: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Ambitos,
      key: 'id_ambito'
    }
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  }
});

// 4.7 Tags Model
const Tags = sequelize.define('Tags', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  }
});

// 4.8 TiposCapex Model (Catálogo de tipos CAPEX administrables)
const TiposCapex = sequelize.define('Tipos_Capex', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
}, { timestamps: false });

// 4.9 SubtiposCapex Model (Subtipos vinculados a un tipo CAPEX)
const SubtiposCapex = sequelize.define('Subtipos_Capex', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_tipo_capex: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: TiposCapex,
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  }
}, {
  timestamps: false,
  indexes: [
    { name: 'idx_subtipos_capex_tipo', fields: ['id_tipo_capex'] }
  ]
});

// 4.95 PortfolioBudgets Model (Presupuestos aprobados por tipo/subtipo capex en un portfolio)
const PortfolioBudgets = sequelize.define('Portfolio_Budgets', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  portfolio_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Portfolios,
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  id_tipo_capex: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: TiposCapex,
      key: 'id'
    },
    onDelete: 'NO ACTION'
  },
  id_subtipo_capex: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: SubtiposCapex,
      key: 'id'
    },
    onDelete: 'NO ACTION'
  },
  importe: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: false,
    defaultValue: 0.00
  }
}, {
  timestamps: false,
  tableName: 'Portfolio_Budgets',
  indexes: [
    { name: 'idx_portfolio_budgets_portfolio', fields: ['portfolio_id'] },
    { name: 'idx_portfolio_budgets_tipo', fields: ['id_tipo_capex'] },
    { name: 'idx_portfolio_budgets_subtipo', fields: ['id_subtipo_capex'] }
  ]
});

// 5. [Eliminado] KeyUsers model fue reemplazado por ContactosProveedor

// 6. Proyectos Model
const Proyectos = sequelize.define('Proyectos', {
  id_proyecto: {
    type: DataTypes.STRING,
    primaryKey: true, // Custom format: PRJ-YYYY-XXX
    allowNull: false
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  nombre_proyecto: {
    type: DataTypes.STRING,
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  id_pm: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  id_proveedor: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Proveedores,
      key: 'id_proveedor'
    },
    onDelete: 'NO ACTION'
  },
  id_ambito: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Ambitos,
      key: 'id_ambito'
    }
  },
  id_sede: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Sedes,
      key: 'id_sede'
    }
  },
  id_sede_distribuir: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Sedes,
      key: 'id_sede'
    },
    onDelete: 'NO ACTION'
  },
  id_sponsor: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: ContactosProveedor,
      key: 'id_contacto'
    },
    onDelete: 'NO ACTION'
  },
  id_estado: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: EstadosProyecto,
      key: 'id_estado'
    }
  },
  id_workflow: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Workflows,
      key: 'id'
    }
  },
  portfolio_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Portfolios,
      key: 'id'
    }
  },
  url_sharepoint: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  es_iniciativa_ligera: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  estado_proyecto: {
    type: DataTypes.VIRTUAL,
    get() {
      return this.Estado ? this.Estado.nombre_estado : null;
    }
  },
  indicador_rag: {
    type: DataTypes.ENUM('VERDE', 'AMARILLO', 'ROJO'),
    allowNull: false,
    defaultValue: 'VERDE'
  },
  avance_porcentaje: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100
    }
  },
  fecha_inicio: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  fecha_fin_inicial: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  es_capex: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  codigo_capex: {
    type: DataTypes.STRING,
    allowNull: true
  },
  id_tipo_capex: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: TiposCapex,
      key: 'id'
    },
    onDelete: 'NO ACTION'
  },
  id_subtipo_capex: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: SubtiposCapex,
      key: 'id'
    },
    onDelete: 'NO ACTION'
  },
  es_estrategico: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  budget_inicial: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: true
  },
  budget_notas: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // Weekly Communication Plan
  com_semanal_activo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  com_semanal_finalidad: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // Monthly Communication Plan
  com_mensual_activo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  com_mensual_finalidad: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // SteerCo Communication Plan
  com_steerco_activo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  com_steerco_finalidad: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // Scope (Alcance) Columns
  alcance_por_que: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  alcance_objetivo: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  alcance_resultados: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  alcance_limitaciones: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  alcance_integraciones: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  alcance_desarrollo: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // Closing Criteria (Cierre) Columns
  cierre_aceptacion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  cierre_exito: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  fecha_peticion: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_alcance_definido: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_aprobacion: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_planificacion: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_kickoff: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_go_live: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_cierre: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  modifiedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  }
}, {
  indexes: [
    { name: 'idx_proyectos_id_pm', fields: ['id_pm'] },
    { name: 'idx_proyectos_id_proveedor', fields: ['id_proveedor'] },
    { name: 'idx_proyectos_id_sede', fields: ['id_sede'] },
    { name: 'idx_proyectos_id_sponsor', fields: ['id_sponsor'] },
    { name: 'idx_proyectos_id_estado', fields: ['id_estado'] },
    { name: 'idx_proyectos_id_workflow', fields: ['id_workflow'] },
    { name: 'idx_proyectos_portfolio_id', fields: ['portfolio_id'] }
  ]
});

// Join tables for Many-to-Many// Association tables
const ProyectoContactos = sequelize.define('Proyecto_Contactos', {
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    primaryKey: true
  },
  id_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true
  },
  rol: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'Usuario funcional'
  },
  raci: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'I'
  }
}, { 
  timestamps: false,
  indexes: [
    { name: 'idx_proyecto_contactos_contacto', fields: ['id_contacto'] }
  ]
});

const ProyectoComSemanalContacto = sequelize.define('Proyecto_ComSemanal_Contacto', {
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    primaryKey: true
  },
  id_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true
  }
}, { 
  timestamps: false,
  indexes: [
    { name: 'idx_proj_comsem_contacto', fields: ['id_contacto'] }
  ]
});

const ProyectoComMensualContacto = sequelize.define('Proyecto_ComMensual_Contacto', {
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    primaryKey: true
  },
  id_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true
  }
}, { 
  timestamps: false,
  indexes: [
    { name: 'idx_proj_commens_contacto', fields: ['id_contacto'] }
  ]
});

const ProyectoComSteerCoContacto = sequelize.define('Proyecto_SteerCo_Contacto', {
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    primaryKey: true
  },
  id_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true
  }
}, { 
  timestamps: false,
  indexes: [
    { name: 'idx_proj_steerco_contacto', fields: ['id_contacto'] }
  ]
});

const ProyectoTags = sequelize.define('Proyecto_Tags', {
  proyecto_id: {
    type: DataTypes.STRING,
    allowNull: false,
    primaryKey: true
  },
  tag_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    primaryKey: true
  }
}, {
  timestamps: false,
  tableName: 'Proyecto_Tags',
  indexes: [
    { name: 'idx_proyecto_tags_tag', fields: ['tag_id'] }
  ]
});

// 7. Incidencias Model
const Incidencias = sequelize.define('Incidencias', {
  id_incidencia: {
    type: DataTypes.STRING, // Format: INC-YYYY-XXX
    primaryKey: true,
    allowNull: false
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  titulo: {
    type: DataTypes.STRING,
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  tipo_incidencias: {
    type: DataTypes.ENUM('TECNICA', 'RETRASO_PLAZOS', 'PROVEEDOR_DESAPARECIDO', 'PRESUPUESTARIA'),
    allowNull: false
  },
  criticidad: {
    type: DataTypes.ENUM('BLOQUEANTE', 'ALTA', 'MEDIA', 'BAJA'),
    allowNull: false
  },
  estado: {
    type: DataTypes.ENUM('ABIERTA', 'EN_PROCESO', 'RESUELTA', 'CANCELADA'),
    allowNull: false,
    defaultValue: 'ABIERTA'
  },
  fecha_apertura: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  fecha_cierre: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  solucion_aplicada: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  modifiedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  id_tarea: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  validate: {
    requiredSolutionOnResolved() {
      if (this.estado === 'RESUELTA' && (!this.solucion_aplicada || this.solucion_aplicada.trim() === '')) {
        throw new Error('La solución aplicada es obligatoria cuando la incidencia está RESUELTA.');
      }
    }
  },
  indexes: [
    { name: 'idx_incidencias_id_proyecto', fields: ['id_proyecto'] }
  ]
});

// 8. Riesgos Model
const Riesgos = sequelize.define('Riesgos', {
  id_riesgo: {
    type: DataTypes.STRING, // Format: RSG-YYYY-XXX
    primaryKey: true,
    allowNull: false
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  titulo_riesgo: {
    type: DataTypes.STRING,
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  probabilidad: {
    type: DataTypes.ENUM('ALTA', 'MEDIA', 'BAJA'),
    allowNull: false
  },
  impacto: {
    type: DataTypes.ENUM('ALTA', 'MEDIA', 'BAJA'),
    allowNull: false
  },
  plan_mitigacion: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  estado_riesgo: {
    type: DataTypes.ENUM('ACTIVO', 'CERRADO'),
    allowNull: false,
    defaultValue: 'ACTIVO'
  },
  fecha_proxima_revision: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  modifiedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  id_tarea: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  indexes: [
    { name: 'idx_riesgos_id_proyecto', fields: ['id_proyecto'] }
  ]
});

// 9. LeccionesAprendidas Model (Knowledge Base)
const LeccionesAprendidas = sequelize.define('Lecciones_Aprendidas', {
  id_leccion: {
    type: DataTypes.STRING,
    primaryKey: true,
    allowNull: false
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  tipo_leccion: {
    type: DataTypes.ENUM('BUENA_PRACTICA', 'ERROR_A_EVITAR'),
    allowNull: false,
    defaultValue: 'BUENA_PRACTICA'
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: true,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'SET NULL'
  },
  id_proveedor: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Proveedores,
      key: 'id_proveedor'
    },
    onDelete: 'SET NULL'
  },
  titulo: {
    type: DataTypes.STRING,
    allowNull: false
  },
  contexto: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  recomendacion_futura: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  fecha_registro: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  indexes: [
    { name: 'idx_lecciones_id_proyecto', fields: ['id_proyecto'] },
    { name: 'idx_lecciones_id_proveedor', fields: ['id_proveedor'] }
  ]
});


// 9.5 TiposFactura Model
const TiposFactura = sequelize.define('Tipos_Factura', {
  id_tipo_factura: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nombre: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  orden: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  code: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
}, {
  tableName: 'Tipos_Factura'
});

// 10. Facturas Model
const Facturas = sequelize.define('Facturas', {
  id_interno_factura: {
    type: DataTypes.STRING, // Format: FAC-YYYY-XXX
    primaryKey: true,
    allowNull: false
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  id_proveedor: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Proveedores,
      key: 'id_proveedor'
    }
  },
  id_tipo_factura: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: TiposFactura,
      key: 'id_tipo_factura'
    }
  },
  numero_factura: {
    type: DataTypes.STRING,
    allowNull: true
  },
  concepto: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  fecha_factura: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  importe: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: false
  },
  estado: {
    type: DataTypes.ENUM('PENDIENTE_DE_RECIBIR', 'RECIBIDA'),
    allowNull: false
  },
  PO: {
    type: DataTypes.STRING,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  modifiedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  }
}, {
  indexes: [
    { name: 'idx_facturas_id_proyecto', fields: ['id_proyecto'] },
    { name: 'idx_facturas_id_proveedor', fields: ['id_proveedor'] }
  ]
});

// 11. CambiosAlcance Model
const CambiosAlcance = sequelize.define('Cambios_Alcance', {
  id_cambio: {
    type: DataTypes.STRING, // Format: CR-YYYY-XXX
    primaryKey: true,
    allowNull: false
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  fecha_solicitud: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  fecha_resolucion: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  id_solicitante_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: ContactosProveedor,
      key: 'id_contacto'
    }
  },
  id_aprobador_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: ContactosProveedor,
      key: 'id_contacto'
    }
  },
  estado_cambio: {
    type: DataTypes.ENUM('SOLICITADO', 'APROBADO', 'RECHAZADO'),
    allowNull: false,
    defaultValue: 'SOLICITADO'
  },
  descripcion_motivo: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  impacta_importe: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  importe_impacto: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  impacta_tiempo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  dias_impacto: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  modifiedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  }
}, {
  tableName: 'Cambios_Alcance'
});

// 12. Tareas Model
const Tareas = sequelize.define('Tareas', {
  id_tarea: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  titulo_tarea: {
    type: DataTypes.STRING,
    allowNull: false
  },
  descripcion: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  es_hito: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  estado: {
    type: DataTypes.ENUM('SIN INICIAR', 'EN CURSO', 'COMPLETADA'),
    allowNull: false,
    defaultValue: 'SIN INICIAR'
  },
  fecha_limite: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  fecha_original_cierre: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_actual_cierre: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  fecha_real_cierre: {
    type: DataTypes.DATEONLY,
    allowNull: true
  }
}, {
  indexes: [
    { name: 'idx_tareas_id_proyecto', fields: ['id_proyecto'] }
  ]
});

// 13. ComentariosProyecto Model
const ComentariosProyecto = sequelize.define('Comentarios_Proyecto', {
  id_comentario: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  texto_comentario: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  es_importante: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  para_direccion: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  fecha_registro: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  editado: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  id_usuario_modificacion: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  fecha_modificacion: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'Comentarios_Proyecto',
  indexes: [
    { name: 'idx_comentarios_id_proyecto', fields: ['id_proyecto'] },
    { name: 'idx_comentarios_id_usuario', fields: ['id_usuario'] },
    { name: 'idx_comentarios_id_usuario_mod', fields: ['id_usuario_modificacion'] }
  ]
});

// 13b. ComentariosDireccionProyecto Model
const ComentariosDireccionProyecto = sequelize.define('Comentarios_Direccion', {
  id_comentario: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  uuid_v7: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING,
    allowNull: false,
    references: {
      model: Proyectos,
      key: 'id_proyecto'
    },
    onDelete: 'CASCADE'
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  texto_comentario: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  es_importante: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  fecha_registro: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  editado: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  id_usuario_modificacion: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Usuarios,
      key: 'id_usuario'
    }
  },
  fecha_modificacion: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'Comentarios_Direccion',
  indexes: [
    { name: 'idx_comentarios_dir_id_proyecto', fields: ['id_proyecto'] },
    { name: 'idx_comentarios_dir_id_usuario', fields: ['id_usuario'] },
    { name: 'idx_comentarios_dir_id_usuario_mod', fields: ['id_usuario_modificacion'] }
  ]
});

// 14. PlanesComunicacion Model
const PlanesComunicacion = sequelize.define('Planes_Comunicacion', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_proyecto: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  titulo: {
    type: DataTypes.STRING,
    allowNull: false
  },
  finalidad: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  periodicidad: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'SEMANAL'
  },
  intervalo: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1
  },
  dia_semana: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  dia_mes: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  activo: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  }
});

// 15. PlanComunicacionContacto Model (Pivot)
const PlanComunicacionContacto = sequelize.define('Plan_Comunicacion_Contacto', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_plan_comunicacion: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  id_contacto: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
});

// 16. PlanComunicacionLog Model (Auditoría)
const PlanComunicacionLog = sequelize.define('Plan_Comunicacion_Log', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_plan_comunicacion: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  id_proyecto: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  fecha_envio: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  destinatarios: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  observaciones: {
    type: DataTypes.TEXT,
    allowNull: true
  }
});

// 17. EncuestasCalidad Model
const EncuestasCalidad = sequelize.define('Encuestas_Calidad', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  id_proyecto: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  concepto: {
    type: DataTypes.STRING,
    allowNull: false
  },
  puntuacion: {
    type: DataTypes.DECIMAL(3, 1),
    allowNull: false
  },
  escala_maxima: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 10
  },
  fecha_evaluacion: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  evaluador: {
    type: DataTypes.STRING,
    allowNull: true
  },
  observaciones: {
    type: DataTypes.TEXT,
    allowNull: true
  }
});

// Set up Associations
// Ambitos Associations
Ambitos.hasMany(Proyectos, { foreignKey: 'id_ambito', as: 'Proyectos' });
Proyectos.belongsTo(Ambitos, { foreignKey: 'id_ambito', as: 'Ambito' });

Ambitos.hasMany(Portfolios, { foreignKey: 'id_ambito', as: 'Portfolios' });
Portfolios.belongsTo(Ambitos, { foreignKey: 'id_ambito', as: 'Ambito' });

Usuarios.belongsToMany(Ambitos, { through: UsuarioAmbitos, foreignKey: 'id_usuario', otherKey: 'id_ambito', as: 'Ambitos' });
Ambitos.belongsToMany(Usuarios, { through: UsuarioAmbitos, foreignKey: 'id_ambito', otherKey: 'id_usuario', as: 'Usuarios' });

// Proveedor has many Contacts
Proveedores.hasMany(ContactosProveedor, { foreignKey: 'id_proveedor', onDelete: 'CASCADE' });
ContactosProveedor.belongsTo(Proveedores, { foreignKey: 'id_proveedor' });

// PM/Usuario has many Projects
Usuarios.hasMany(Proyectos, { foreignKey: 'id_pm' });
Proyectos.belongsTo(Usuarios, { foreignKey: 'id_pm', as: 'PM' });

// Proveedor has many Projects
Proveedores.hasMany(Proyectos, { foreignKey: 'id_proveedor', onDelete: 'NO ACTION' });
Proyectos.belongsTo(Proveedores, { foreignKey: 'id_proveedor', as: 'Proveedor' });

// Sede has many Projects
Sedes.hasMany(Proyectos, { foreignKey: 'id_sede' });
Proyectos.belongsTo(Sedes, { foreignKey: 'id_sede', as: 'Sede' });
Proyectos.belongsTo(Sedes, { foreignKey: 'id_sede_distribuir', as: 'SedeDistribuir' });

// Sponsor Contact has many Projects
ContactosProveedor.hasMany(Proyectos, { foreignKey: 'id_sponsor', onDelete: 'NO ACTION' });
Proyectos.belongsTo(ContactosProveedor, { foreignKey: 'id_sponsor', as: 'Sponsor' });

// Many-to-Many involved Contacts
Proyectos.belongsToMany(ContactosProveedor, { through: ProyectoContactos, foreignKey: 'id_proyecto', as: 'InvolvedContacts' });
ContactosProveedor.belongsToMany(Proyectos, { through: ProyectoContactos, foreignKey: 'id_contacto' });

// Many-to-Many for Weekly Communication
Proyectos.belongsToMany(ContactosProveedor, { through: ProyectoComSemanalContacto, foreignKey: 'id_proyecto', as: 'ComSemanalContactos' });
ContactosProveedor.belongsToMany(Proyectos, { through: ProyectoComSemanalContacto, foreignKey: 'id_contacto' });

// Many-to-Many for Monthly Communication
Proyectos.belongsToMany(ContactosProveedor, { through: ProyectoComMensualContacto, foreignKey: 'id_proyecto', as: 'ComMensualContactos' });
ContactosProveedor.belongsToMany(Proyectos, { through: ProyectoComMensualContacto, foreignKey: 'id_contacto' });

// Many-to-Many for SteerCo Communication
Proyectos.belongsToMany(ContactosProveedor, { through: ProyectoComSteerCoContacto, foreignKey: 'id_proyecto', as: 'ComSteerCoContactos' });
ContactosProveedor.belongsToMany(Proyectos, { through: ProyectoComSteerCoContacto, foreignKey: 'id_contacto' });

// Project has many Incidencias
Proyectos.hasMany(Incidencias, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
Incidencias.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Project has many Risks
Proyectos.hasMany(Riesgos, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
Riesgos.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Project has many LeccionesAprendidas
Proyectos.hasMany(LeccionesAprendidas, { foreignKey: 'id_proyecto', onDelete: 'SET NULL' });
LeccionesAprendidas.belongsTo(Proyectos, { foreignKey: 'id_proyecto', as: 'Proyecto' });

// Vendor has many LeccionesAprendidas
Proveedores.hasMany(LeccionesAprendidas, { foreignKey: 'id_proveedor', onDelete: 'SET NULL' });
LeccionesAprendidas.belongsTo(Proveedores, { foreignKey: 'id_proveedor', as: 'Proveedore' });


// Project has many Facturas
Proyectos.hasMany(Facturas, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
Facturas.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Vendor has many Facturas
Proveedores.hasMany(Facturas, { foreignKey: 'id_proveedor' });
Facturas.belongsTo(Proveedores, { foreignKey: 'id_proveedor', as: 'Proveedor' });

// TiposFactura has many Facturas
TiposFactura.hasMany(Facturas, { foreignKey: 'id_tipo_factura' });
Facturas.belongsTo(TiposFactura, { foreignKey: 'id_tipo_factura', as: 'TipoFactura' });

// Project has many CambiosAlcance
Proyectos.hasMany(CambiosAlcance, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
CambiosAlcance.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Contacts link to CambiosAlcance
ContactosProveedor.hasMany(CambiosAlcance, { foreignKey: 'id_solicitante_contacto' });
CambiosAlcance.belongsTo(ContactosProveedor, { foreignKey: 'id_solicitante_contacto', as: 'Solicitante' });

ContactosProveedor.hasMany(CambiosAlcance, { foreignKey: 'id_aprobador_contacto' });
CambiosAlcance.belongsTo(ContactosProveedor, { foreignKey: 'id_aprobador_contacto', as: 'Aprobador' });

// Project has many Tareas
Proyectos.hasMany(Tareas, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
Tareas.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Tareas links to Incidencias and Riesgos
Tareas.hasMany(Incidencias, { foreignKey: 'id_tarea' });
Incidencias.belongsTo(Tareas, { foreignKey: 'id_tarea', as: 'tarea' });

Tareas.hasMany(Riesgos, { foreignKey: 'id_tarea' });
Riesgos.belongsTo(Tareas, { foreignKey: 'id_tarea', as: 'tarea' });

// EstadosProyecto has many Proyectos
EstadosProyecto.hasMany(Proyectos, { foreignKey: 'id_estado', as: 'Proyectos' });
Proyectos.belongsTo(EstadosProyecto, { foreignKey: 'id_estado', as: 'Estado' });

// Workflows associations
Workflows.hasMany(Proyectos, { foreignKey: 'id_workflow', as: 'Proyectos' });
Proyectos.belongsTo(Workflows, { foreignKey: 'id_workflow', as: 'Workflow' });

Ambitos.hasMany(Workflows, { foreignKey: 'id_ambito', as: 'Workflows' });
Workflows.belongsTo(Ambitos, { foreignKey: 'id_ambito', as: 'Ambito' });

// Project has many ComentariosProyecto
Proyectos.hasMany(ComentariosProyecto, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
ComentariosProyecto.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Usuario has many ComentariosProyecto (Autor)
Usuarios.hasMany(ComentariosProyecto, { foreignKey: 'id_usuario', onDelete: 'NO ACTION' });
ComentariosProyecto.belongsTo(Usuarios, { foreignKey: 'id_usuario', as: 'Autor', onDelete: 'NO ACTION' });

// Usuario has many ComentariosProyecto (Editor)
Usuarios.hasMany(ComentariosProyecto, { foreignKey: 'id_usuario_modificacion', onDelete: 'NO ACTION' });
ComentariosProyecto.belongsTo(Usuarios, { foreignKey: 'id_usuario_modificacion', as: 'Editor', onDelete: 'NO ACTION' });

// Project has many ComentariosDireccionProyecto
Proyectos.hasMany(ComentariosDireccionProyecto, { foreignKey: 'id_proyecto', onDelete: 'CASCADE' });
ComentariosDireccionProyecto.belongsTo(Proyectos, { foreignKey: 'id_proyecto' });

// Usuario has many ComentariosDireccionProyecto (Autor)
Usuarios.hasMany(ComentariosDireccionProyecto, { foreignKey: 'id_usuario', onDelete: 'NO ACTION' });
ComentariosDireccionProyecto.belongsTo(Usuarios, { foreignKey: 'id_usuario', as: 'Autor', onDelete: 'NO ACTION' });

// Usuario has many ComentariosDireccionProyecto (Editor)
Usuarios.hasMany(ComentariosDireccionProyecto, { foreignKey: 'id_usuario_modificacion', onDelete: 'NO ACTION' });
ComentariosDireccionProyecto.belongsTo(Usuarios, { foreignKey: 'id_usuario_modificacion', as: 'Editor', onDelete: 'NO ACTION' });

// Portfolios associations
Portfolios.hasMany(Proyectos, { foreignKey: 'portfolio_id', as: 'Proyectos' });
Proyectos.belongsTo(Portfolios, { foreignKey: 'portfolio_id', as: 'Portfolio' });

// Tags associations (Many-to-Many)
Proyectos.belongsToMany(Tags, { through: ProyectoTags, foreignKey: 'proyecto_id', otherKey: 'tag_id', as: 'Tags' });
Tags.belongsToMany(Proyectos, { through: ProyectoTags, foreignKey: 'tag_id', otherKey: 'proyecto_id', as: 'Proyectos' });

// TiposCapex / SubtiposCapex associations
TiposCapex.hasMany(SubtiposCapex, { foreignKey: 'id_tipo_capex', as: 'Subtipos', onDelete: 'CASCADE' });
SubtiposCapex.belongsTo(TiposCapex, { foreignKey: 'id_tipo_capex', as: 'Tipo' });

TiposCapex.hasMany(Proyectos, { foreignKey: 'id_tipo_capex', onDelete: 'NO ACTION' });
Proyectos.belongsTo(TiposCapex, { foreignKey: 'id_tipo_capex', as: 'TipoCapex' });

SubtiposCapex.hasMany(Proyectos, { foreignKey: 'id_subtipo_capex', onDelete: 'NO ACTION' });
Proyectos.belongsTo(SubtiposCapex, { foreignKey: 'id_subtipo_capex', as: 'SubtipoCapex' });

// PortfolioBudgets associations
Portfolios.hasMany(PortfolioBudgets, { foreignKey: 'portfolio_id', as: 'Presupuestos', onDelete: 'CASCADE' });
PortfolioBudgets.belongsTo(Portfolios, { foreignKey: 'portfolio_id', as: 'Portfolio' });

TiposCapex.hasMany(PortfolioBudgets, { foreignKey: 'id_tipo_capex', onDelete: 'NO ACTION' });
PortfolioBudgets.belongsTo(TiposCapex, { foreignKey: 'id_tipo_capex', as: 'TipoCapex' });

SubtiposCapex.hasMany(PortfolioBudgets, { foreignKey: 'id_subtipo_capex', onDelete: 'NO ACTION' });
PortfolioBudgets.belongsTo(SubtiposCapex, { foreignKey: 'id_subtipo_capex', as: 'SubtipoCapex' });

// PlanesComunicacion associations
Proyectos.hasMany(PlanesComunicacion, { foreignKey: 'id_proyecto', as: 'PlanesComunicacion', onDelete: 'CASCADE' });
PlanesComunicacion.belongsTo(Proyectos, { foreignKey: 'id_proyecto', as: 'Proyecto' });

PlanesComunicacion.belongsToMany(ContactosProveedor, { through: PlanComunicacionContacto, foreignKey: 'id_plan_comunicacion', otherKey: 'id_contacto', as: 'Contactos' });
ContactosProveedor.belongsToMany(PlanesComunicacion, { through: PlanComunicacionContacto, foreignKey: 'id_contacto', otherKey: 'id_plan_comunicacion', as: 'PlanesComunicacion' });

PlanesComunicacion.hasMany(PlanComunicacionLog, { foreignKey: 'id_plan_comunicacion', as: 'Logs', onDelete: 'SET NULL' });
PlanComunicacionLog.belongsTo(PlanesComunicacion, { foreignKey: 'id_plan_comunicacion', as: 'PlanComunicacion' });

Proyectos.hasMany(PlanComunicacionLog, { foreignKey: 'id_proyecto', as: 'LogsComunicacion', onDelete: 'CASCADE' });
PlanComunicacionLog.belongsTo(Proyectos, { foreignKey: 'id_proyecto', as: 'Proyecto' });
PlanComunicacionLog.belongsTo(Usuarios, { foreignKey: 'id_usuario', as: 'Usuario' });

// EncuestasCalidad associations
Proyectos.hasMany(EncuestasCalidad, { foreignKey: 'id_proyecto', as: 'Encuestas', onDelete: 'CASCADE' });
EncuestasCalidad.belongsTo(Proyectos, { foreignKey: 'id_proyecto', as: 'Proyecto' });

// Audit associations
[Proyectos, Facturas, Riesgos, Incidencias, CambiosAlcance].forEach(Model => {
  Model.belongsTo(Usuarios, { foreignKey: 'createdBy', as: 'Creator', onDelete: 'NO ACTION' });
  Model.belongsTo(Usuarios, { foreignKey: 'modifiedBy', as: 'Modifier', onDelete: 'NO ACTION' });
});

// SystemConfig Model
const SystemConfig = sequelize.define('System_Config', {
  clave: {
    type: DataTypes.STRING(100),
    primaryKey: true,
    allowNull: false
  },
  valor: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  descripcion: {
    type: DataTypes.STRING(255),
    allowNull: true
  }
}, {
  tableName: 'System_Config'
});

// KpiSnapshots Model
const KpiSnapshots = sequelize.define('Kpi_Snapshots', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  fecha: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  metric_key: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  metric_value: {
    type: DataTypes.FLOAT,
    allowNull: false
  },
  portfolio_id: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  tableName: 'Kpi_Snapshots',
  indexes: [
    { name: 'idx_kpi_snapshots_lookup', fields: ['fecha', 'metric_key', 'portfolio_id'] }
  ]
});

// FeedbackReports Model (User feedback: bugs & feature improvements)
const FeedbackReports = sequelize.define('Feedback_Reports', {
  id_feedback: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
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
    allowNull: false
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
    allowNull: true
  },
  fecha_resolucion: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'Feedback_Reports',
  indexes: [
    { name: 'idx_feedback_estado', fields: ['estado'] },
    { name: 'idx_feedback_id_usuario', fields: ['id_usuario'] },
    { name: 'idx_feedback_tipo', fields: ['tipo'] },
    { name: 'idx_feedback_created_at', fields: ['createdAt'] }
  ]
});

FeedbackReports.belongsTo(Usuarios, { foreignKey: 'id_usuario', as: 'Autor' });
FeedbackReports.belongsTo(Usuarios, { foreignKey: 'id_usuario_resolucion', as: 'Resolutor' });
FeedbackReports.belongsTo(Ambitos, { foreignKey: 'id_ambito', as: 'Ambito' });

// ActiveSessions Model (Monitoreo de sesiones activas en tiempo real)
const ActiveSessions = sequelize.define('Active_Sessions', {
  id_sesion: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv7(),
    primaryKey: true,
    allowNull: false
  },
  id_usuario: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Usuarios,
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
      model: Ambitos,
      key: 'id_ambito'
    },
    onDelete: 'SET NULL'
  },
  primera_conexion: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  ultimo_acceso: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'Active_Sessions',
  indexes: [
    { name: 'idx_active_sessions_ultimo_acceso', fields: ['ultimo_acceso'] },
    { name: 'idx_active_sessions_id_usuario', fields: ['id_usuario'] },
    { name: 'idx_active_sessions_id_ambito', fields: ['id_ambito'] }
  ]
});

ActiveSessions.belongsTo(Usuarios, { foreignKey: 'id_usuario', as: 'Usuario' });
Usuarios.hasMany(ActiveSessions, { foreignKey: 'id_usuario', as: 'Sesiones' });

ActiveSessions.belongsTo(Ambitos, { foreignKey: 'id_ambito', as: 'Ambito' });
Ambitos.hasMany(ActiveSessions, { foreignKey: 'id_ambito', as: 'Sesiones' });

module.exports = {
  sequelize,
  Sedes,
  Proveedores,
  ContactosProveedor,
  Usuarios,
  EstadosProyecto,
  Proyectos,
  ProyectoContactos,
  ProyectoComSemanalContacto,
  ProyectoComMensualContacto,
  ProyectoComSteerCoContacto,
  PlanesComunicacion,
  PlanComunicacionContacto,
  PlanComunicacionLog,
  EncuestasCalidad,
  Incidencias,
  Riesgos,
  LeccionesAprendidas,
  Facturas,
  CambiosAlcance,
  Tareas,
  EstadoTareasPlantilla,
  ComentariosProyecto,
  ComentariosDireccionProyecto,

  Portfolios,
  Tags,
  ProyectoTags,
  TiposCapex,
  SubtiposCapex,
  PortfolioBudgets,
  TiposFactura,
  SystemConfig,
  KpiSnapshots,
  Ambitos,
  UsuarioAmbitos,
  Workflows,
  WorkflowEstados,
  FeedbackReports,
  ActiveSessions
};



