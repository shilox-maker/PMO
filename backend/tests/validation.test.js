const Joi = require('joi');
const {
  projectCreateSchema,
  projectUpdateSchema,
  invoiceCreateSchema,
  invoiceBatchCreateSchema,
  issueCreateSchema,
  validateBody
} = require('../middlewares/validation');


describe('Payload Validation Schemas (Joi)', () => {
  
  describe('Project Create Schema', () => {
    it('debería validar correctamente un proyecto válido completo', () => {
      const validProject = {
        id_proyecto: 'PRJ-2026-001',
        nombre_proyecto: 'Proyecto Migración Azure SQL',
        descripcion: 'Migración del backend de SQLite a Azure SQL Server.',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06',
        es_capex: false,
        budget_inicial: 50000.00
      };
      
      const { error } = projectCreateSchema.validate(validProject);
      expect(error).toBeUndefined();
    });

    it('debería permitir crear un proyecto sin id_proyecto (para auto-asignación)', () => {
      const projectWithoutId = {
        nombre_proyecto: 'Proyecto Auto ID',
        descripcion: 'Test auto id',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06'
      };
      
      const { error: err1 } = projectCreateSchema.validate(projectWithoutId);
      expect(err1).toBeUndefined();

      const { error: err2 } = projectCreateSchema.validate({ ...projectWithoutId, id_proyecto: '' });
      expect(err2).toBeUndefined();
    });

    it('debería fallar si el formato del id_proyecto no es correcto', () => {
      const invalidProject = {
        id_proyecto: 'INVALID-ID',
        nombre_proyecto: 'Proyecto Invalido',
        descripcion: 'Un proyecto con ID erroneo',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06'
      };
      
      const { error } = projectCreateSchema.validate(invalidProject);
      expect(error).toBeDefined();
      expect(error.details[0].message).toContain('El ID del proyecto debe tener el formato PRJ-YYYY-XXX');
    });

    it('debería permitir crear proyecto CAPEX sin codigo_capex ni presupuesto', () => {
      const capexProjectWithoutCode = {
        id_proyecto: 'PRJ-2026-002',
        nombre_proyecto: 'Proyecto CAPEX sin codigo ni presupuesto',
        descripcion: 'Capex test',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06',
        es_capex: true
      };
      
      const { error } = projectCreateSchema.validate(capexProjectWithoutCode);
      expect(error).toBeUndefined();
    });

    it('debería permitir budget_inicial como null, cadena vacía "", 0 o undefined', () => {
      const baseProject = {
        id_proyecto: 'PRJ-2026-003',
        nombre_proyecto: 'Proyecto Sin Presupuesto',
        descripcion: 'Test sin budget',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06'
      };

      // Sin campo
      expect(projectCreateSchema.validate(baseProject).error).toBeUndefined();

      // Con null
      expect(projectCreateSchema.validate({ ...baseProject, budget_inicial: null }).error).toBeUndefined();

      // Con cadena vacía ''
      expect(projectCreateSchema.validate({ ...baseProject, budget_inicial: '' }).error).toBeUndefined();

      // Con 0
      expect(projectCreateSchema.validate({ ...baseProject, budget_inicial: 0 }).error).toBeUndefined();

      // Con budget_notas
      expect(projectCreateSchema.validate({ ...baseProject, budget_inicial: '', budget_notas: 'Notas preliminares' }).error).toBeUndefined();
    });

    it('debería fallar si budget_inicial es un número negativo', () => {
      const negativeBudgetProject = {
        id_proyecto: 'PRJ-2026-004',
        nombre_proyecto: 'Proyecto Presupuesto Negativo',
        descripcion: 'Test budget negativo',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06',
        budget_inicial: -500
      };

      const { error } = projectCreateSchema.validate(negativeBudgetProject);
      expect(error).toBeDefined();
    });

    it('debería pasar la validación de CAPEX si se incluye codigo_capex y presupuesto', () => {
      const capexProjectWithCode = {
        id_proyecto: 'PRJ-2026-002',
        nombre_proyecto: 'Proyecto CAPEX con codigo',
        descripcion: 'Capex test',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06',
        es_capex: true,
        codigo_capex: 'CPX-999-AZ',
        budget_inicial: 50000
      };
      
      const { error } = projectCreateSchema.validate(capexProjectWithCode);
      expect(error).toBeUndefined();
    });

    it('debería permitir crear y actualizar proyecto sin partner / socio tecnológico (id_proveedor opcional, null o vacío)', () => {
      const projectWithoutPartner = {
        id_proyecto: 'PRJ-2026-005',
        nombre_proyecto: 'Proyecto Sin Partner',
        descripcion: 'Test partner opcional',
        id_pm: 1,
        id_sede: 2,
        fecha_inicio: '2026-07-06'
      };

      // Create: sin campo
      expect(projectCreateSchema.validate(projectWithoutPartner).error).toBeUndefined();
      // Create: con null
      expect(projectCreateSchema.validate({ ...projectWithoutPartner, id_proveedor: null }).error).toBeUndefined();
      // Create: con cadena vacía ''
      expect(projectCreateSchema.validate({ ...projectWithoutPartner, id_proveedor: '' }).error).toBeUndefined();

      // Update: sin campo
      expect(projectUpdateSchema.validate({ nombre_proyecto: 'Nombre Editado' }).error).toBeUndefined();
      // Update: con null
      expect(projectUpdateSchema.validate({ id_proveedor: null }).error).toBeUndefined();
      // Update: con cadena vacía ''
      expect(projectUpdateSchema.validate({ id_proveedor: '' }).error).toBeUndefined();
      // Update: con id válido
      expect(projectUpdateSchema.validate({ id_proveedor: 10 }).error).toBeUndefined();
    });
  });

  describe('Invoice Create Schema', () => {
    it('debería requerir campos obligatorios como id_proyecto, concepto e importe', () => {
      const emptyInvoice = {};
      const { error } = invoiceCreateSchema.validate(emptyInvoice, { abortEarly: false });
      expect(error).toBeDefined();
      const fields = error.details.map(d => d.context.key);
      expect(fields).toContain('id_proyecto');
      expect(fields).toContain('concepto');
      expect(fields).toContain('fecha_factura');
      expect(fields).toContain('importe');
      expect(fields).toContain('estado');
    });

    it('debería validar id_tipo_factura opcional como entero o null', () => {
      const validInvoiceWithTipo = {
        id_proyecto: 'PRJ-2026-001',
        concepto: 'Prueba',
        fecha_factura: '2026-07-23',
        importe: 1000,
        estado: 'RECIBIDA',
        id_tipo_factura: 2
      };
      const { error } = invoiceCreateSchema.validate(validInvoiceWithTipo);
      expect(error).toBeUndefined();
    });
  });

  describe('Invoice Batch Create Schema', () => {
    it('debería validar correctamente un array de facturas en items', () => {
      const validBatch = {
        items: [
          {
            id_proyecto: 'PRJ-2026-001',
            concepto: 'Cuota 1/3',
            fecha_factura: '2026-07-23',
            importe: 500,
            estado: 'PENDIENTE_DE_RECIBIR'
          },
          {
            id_proyecto: 'PRJ-2026-001',
            concepto: 'Cuota 2/3',
            fecha_factura: '2026-08-23',
            importe: 500,
            estado: 'PENDIENTE_DE_RECIBIR'
          }
        ]
      };
      const { error } = invoiceBatchCreateSchema.validate(validBatch);
      expect(error).toBeUndefined();
    });

    it('debería validar correctamente un array de facturas en la clave facturas', () => {
      const validBatchFacturas = {
        facturas: [
          {
            id_proyecto: 'PRJ-2026-001',
            concepto: 'Cuota 1/2',
            fecha_factura: '2026-07-23',
            importe: 300,
            estado: 'PENDIENTE_DE_RECIBIR'
          }
        ]
      };
      const { error } = invoiceBatchCreateSchema.validate(validBatchFacturas);
      expect(error).toBeUndefined();
    });

    it('debería fallar si items está vacío o no se proporciona ninguna lista', () => {
      const emptyBatch = { items: [] };
      const { error } = invoiceBatchCreateSchema.validate(emptyBatch);
      expect(error).toBeDefined();

      const emptyObject = {};
      const { error: errEmpty } = invoiceBatchCreateSchema.validate(emptyObject);
      expect(errEmpty).toBeDefined();
    });
  });


  describe('Issue Create Schema', () => {
    it('debería requerir solucion_aplicada obligatoriamente cuando el estado sea RESUELTA', () => {
      const resolvedIssueWithoutSolution = {
        id_proyecto: 'PRJ-2026-001',
        titulo: 'Fallo de conexion en test',
        descripcion: 'Timeout de la red',
        tipo_incidencias: 'TECNICA',
        criticidad: 'ALTA',
        estado: 'RESUELTA',
        fecha_apertura: '2026-07-06'
      };
      
      const { error } = issueCreateSchema.validate(resolvedIssueWithoutSolution);
      expect(error).toBeDefined();
      expect(error.details[0].message).toContain('La solución aplicada es obligatoria cuando la incidencia está RESUELTA.');
    });

    it('debería permitir solucion_aplicada vacía o no definida cuando el estado sea ABIERTA', () => {
      const openIssueWithoutSolution = {
        id_proyecto: 'PRJ-2026-001',
        titulo: 'Fallo de conexion en test',
        descripcion: 'Timeout de la red',
        tipo_incidencias: 'TECNICA',
        criticidad: 'ALTA',
        estado: 'ABIERTA',
        fecha_apertura: '2026-07-06'
      };
      
      const { error } = issueCreateSchema.validate(openIssueWithoutSolution);
      expect(error).toBeUndefined();
    });
  });

  describe('validateBody Express Middleware', () => {
    it('debería llamar a next() si el payload es válido y limpiar propiedades desconocidas (stripUnknown)', () => {
      const mockReq = {
        body: {
          id_proyecto: 'PRJ-2026-001',
          nombre_proyecto: 'Proyecto Test',
          descripcion: 'Descripción',
          id_pm: 1,
          id_sede: 2,
          fecha_inicio: '2026-07-06',
          propiedad_inyectada_maliciosa: 'hacker'
        }
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const mockNext = jest.fn();

      const middleware = validateBody(projectCreateSchema);
      middleware(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.body.propiedad_inyectada_maliciosa).toBeUndefined(); // stripUnknown en acción
      expect(mockReq.body.id_proyecto).toBe('PRJ-2026-001');
    });

    it('debería responder con error 400 si el payload es inválido', () => {
      const mockReq = {
        body: {
          id_proyecto: 'PRJ-2026-001'
        }
      };
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const mockNext = jest.fn();

      const middleware = validateBody(projectCreateSchema);
      middleware(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.any(String)
      }));
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
