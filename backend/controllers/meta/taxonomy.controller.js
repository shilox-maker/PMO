const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const { 
  Sedes, ContactosProveedor, Proveedores, Usuarios, EstadosProyecto, EstadoTareasPlantilla,
  Portfolios, Tags, TiposCapex, SubtiposCapex, PortfolioBudgets, TiposFactura,
  Workflows, WorkflowEstados, Ambitos
} = require('../../models/index');

const { asyncHandler } = require('../../middlewares/errorHandler');

const getSedes = asyncHandler(async (req, res) => {
  const sedes = await Sedes.findAll({ order: [['orden', 'ASC'], ['nombre_sede', 'ASC']] });
  res.json(sedes);
});

const getContactos = asyncHandler(async (req, res) => {
  const kus = await ContactosProveedor.findAll({
    include: [{ model: Proveedores, attributes: ['nombre_razon_social', 'es_grupo_dacsa'] }],
    order: [['nombre', 'ASC']]
  });
  res.json(kus);
});

const getPms = asyncHandler(async (req, res) => {
  const pms = await Usuarios.findAll({
    where: { activo: true },
    order: [['nombre', 'ASC']]
  });
  res.json(pms);
});

const getChangelog = asyncHandler(async (req, res) => {
  // En despliegue (Azure), el paquete solo contiene el contenido de /backend como raíz del sitio,
  // por lo que CHANGELOG.md se copia junto a él (ver scripts/build-azure-zip.ps1). En desarrollo
  // local, el fichero vive un nivel por encima, en la raíz del monorepo.
  const candidatePaths = [
    path.join(__dirname, '..', '..', 'CHANGELOG.md'),
    path.join(__dirname, '..', '..', '..', 'CHANGELOG.md')
  ];
  const filePath = candidatePaths.find(p => fs.existsSync(p));
  if (!filePath) {
    return res.status(404).json({ error: 'CHANGELOG.md no encontrado.' });
  }
  const content = fs.readFileSync(filePath, 'utf8');
  res.json({ content });
});

const getPortfolioStates = asyncHandler(async (req, res) => {
  const states = await EstadosProyecto.findAll({
    include: [{ model: EstadoTareasPlantilla, as: 'TareasPlantilla' }],
    order: [['orden', 'ASC']]
  });
  res.json(states);
});

const getPortfolioWorkflows = asyncHandler(async (req, res) => {
  const where = { activo: true };
  if (req.currentAmbitoId && req.currentAmbitoId !== 'ALL') {
    where[Op.or] = [
      { id_ambito: null },
      { id_ambito: req.currentAmbitoId }
    ];
  }

  const workflows = await Workflows.findAll({
    where,
    include: [
      {
        model: EstadosProyecto,
        as: 'Estados',
        include: [{ model: EstadoTareasPlantilla, as: 'TareasPlantilla' }],
        through: { attributes: ['orden', 'id'] }
      },
      {
        model: Ambitos,
        as: 'Ambito',
        attributes: ['id_ambito', 'nombre', 'code']
      }
    ],
    order: [
      ['is_default', 'DESC'],
      ['nombre', 'ASC']
    ]
  });

  const formatted = workflows.map(wf => {
    const json = wf.toJSON();
    if (json.Estados && Array.isArray(json.Estados)) {
      json.Estados.sort((a, b) => (a.Workflow_Estados?.orden ?? 0) - (b.Workflow_Estados?.orden ?? 0));
    }
    return json;
  });

  res.json(formatted);
});


const getPortfolios = asyncHandler(async (req, res) => {
  const where = {};
  if (req.currentAmbitoId && req.currentAmbitoId !== 'ALL') {
    where.id_ambito = req.currentAmbitoId;
  }
  const portfolios = await Portfolios.findAll({ where, order: [['nombre', 'ASC']] });
  res.json(portfolios);
});

const getTags = asyncHandler(async (req, res) => {
  const tags = await Tags.findAll({ order: [['nombre', 'ASC']] });
  res.json(tags);
});

const createTag = asyncHandler(async (req, res) => {
  const { nombre } = req.body;
  if (!nombre || !nombre.trim()) {
    return res.status(400).json({ error: 'El nombre del tag es obligatorio.' });
  }
  const existing = await Tags.findOne({ where: { nombre: nombre.trim() } });
  if (existing) {
    return res.json(existing);
  }
  const tag = await Tags.create({ nombre: nombre.trim() });
  res.status(201).json(tag);
});

const getCapexTypes = asyncHandler(async (req, res) => {
  const tipos = await TiposCapex.findAll({
    include: [{ model: SubtiposCapex, as: 'Subtipos' }],
    order: [['orden', 'ASC'], [{ model: SubtiposCapex, as: 'Subtipos' }, 'orden', 'ASC']]
  });
  res.json(tipos);
});

const getPortfolioBudgets = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const budgets = await PortfolioBudgets.findAll({
    where: { portfolio_id: id },
    include: [
      { model: TiposCapex, as: 'TipoCapex', attributes: ['id', 'nombre'] },
      { model: SubtiposCapex, as: 'SubtipoCapex', attributes: ['id', 'nombre'] }
    ]
  });
  res.json(budgets);
});

const getInvoiceTypes = asyncHandler(async (req, res) => {
  await TiposFactura.sync();
  let tipos = await TiposFactura.findAll({
    order: [['orden', 'ASC'], ['nombre', 'ASC']]
  });
  if (tipos.length === 0) {
    const defaultData = [
      'Consultoría Externa', 'Licencias de Software', 'Desarrollos e Integraciones',
      'Infraestructura Tecnológica', 'Migración y Calidad de Datos', 'Viajes y Desplazamientos',
      'Alojamiento', 'Dietas y Comidas', 'Formación', 'Hardware y Equipamiento',
      'Recursos Internos', 'Otros Gastos'
    ].map(nombre => ({ nombre }));
    await TiposFactura.bulkCreate(defaultData);
    tipos = await TiposFactura.findAll({ order: [['orden', 'ASC'], ['nombre', 'ASC']] });
  }
  res.json(tipos);
});

const getHealth = async (req, res) => {
  try {
    const { sequelize } = require('../../models/index');
    await sequelize.authenticate();
    res.json({
      status: 'UP',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'DOWN',
      database: 'disconnected',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
};

const getBootstrap = asyncHandler(async (req, res) => {
  const workflowWhere = { activo: true };
  const portfolioWhere = {};
  if (req.currentAmbitoId && req.currentAmbitoId !== 'ALL') {
    workflowWhere[Op.or] = [
      { id_ambito: null },
      { id_ambito: req.currentAmbitoId }
    ];
    portfolioWhere.id_ambito = req.currentAmbitoId;
  }

  const [
    pms,
    vendors,
    sedes,
    contactos,
    states,
    workflowsRaw,
    portfolios,
    tags,
    capexTypes,
    invoiceTypes
  ] = await Promise.all([
    Usuarios.findAll({
      where: { activo: true },
      order: [['nombre', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching pms:', err.message);
      return [];
    }),
    Proveedores.findAll({
      order: [['nombre_razon_social', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching vendors:', err.message);
      return [];
    }),
    Sedes.findAll({
      order: [['orden', 'ASC'], ['nombre_sede', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching sedes:', err.message);
      return [];
    }),
    ContactosProveedor.findAll({
      include: [{ model: Proveedores, attributes: ['nombre_razon_social', 'es_grupo_dacsa'] }],
      order: [['nombre', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching contactos:', err.message);
      return [];
    }),
    EstadosProyecto.findAll({
      include: [{ model: EstadoTareasPlantilla, as: 'TareasPlantilla' }],
      order: [['orden', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching states:', err.message);
      return [];
    }),
    Workflows.findAll({
      where: workflowWhere,
      include: [
        {
          model: EstadosProyecto,
          as: 'Estados',
          include: [{ model: EstadoTareasPlantilla, as: 'TareasPlantilla' }],
          through: { attributes: ['orden', 'id'] }
        },
        {
          model: Ambitos,
          as: 'Ambito',
          attributes: ['id_ambito', 'nombre', 'code']
        }
      ],
      order: [
        ['is_default', 'DESC'],
        ['nombre', 'ASC']
      ]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching workflows:', err.message);
      return [];
    }),
    Portfolios.findAll({
      where: portfolioWhere,
      order: [['nombre', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching portfolios:', err.message);
      return [];
    }),
    Tags.findAll({
      order: [['nombre', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching tags:', err.message);
      return [];
    }),
    TiposCapex.findAll({
      include: [{ model: SubtiposCapex, as: 'Subtipos' }],
      order: [['orden', 'ASC'], [{ model: SubtiposCapex, as: 'Subtipos' }, 'orden', 'ASC']]
    }).catch(err => {
      console.error('[Bootstrap] Error fetching capexTypes:', err.message);
      return [];
    }),
    TiposFactura.findAll({
      order: [['orden', 'ASC'], ['nombre', 'ASC']]
    }).catch(async (err) => {
      try {
        await TiposFactura.sync();
        return await TiposFactura.findAll({ order: [['orden', 'ASC'], ['nombre', 'ASC']] });
      } catch (syncErr) {
        console.error('[Bootstrap] Error fetching invoiceTypes after sync:', syncErr.message);
        return [];
      }
    })
  ]);

  const workflows = (workflowsRaw || []).map(wf => {
    const json = typeof wf.toJSON === 'function' ? wf.toJSON() : wf;
    if (json.Estados && Array.isArray(json.Estados)) {
      json.Estados.sort((a, b) => (a.Workflow_Estados?.orden ?? 0) - (b.Workflow_Estados?.orden ?? 0));
    }
    return json;
  });

  res.json({
    pms,
    vendors,
    sedes,
    contactos,
    states,
    workflows,
    portfolios,
    tags,
    capexTypes,
    invoiceTypes
  });
});

module.exports = {
  getSedes,
  getContactos,
  getPms,
  getChangelog,
  getPortfolioStates,
  getPortfolioWorkflows,
  getPortfolios,
  getTags,
  createTag,
  getCapexTypes,
  getPortfolioBudgets,
  getInvoiceTypes,
  getHealth,
  getBootstrap
};


