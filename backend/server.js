require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const { sequelize } = require('./models/index');
const umzug = require('./migrate');
const logger = require('./config/logger');
const httpLogger = require('./middlewares/httpLogger');
const { verifyToken } = require('./middlewares/auth');
const { checkMaintenance } = require('./middlewares/maintenance');
const { scopeMiddleware } = require('./middlewares/scopeMiddleware');
const { restrictReadOnly } = require('./middlewares/readOnly.middleware');
const { errorHandler } = require('./middlewares/errorHandler');

// Prevent Node process crashes from throwing 502 Bad Gateway on IIS
process.on('unhandledRejection', (reason, promise) => {
  logger.error('⚠️ [PROCESS WARNING] Unhandled Rejection at: %o reason: %o', promise, reason);
});

process.on('uncaughtException', (err) => {
  logger.error('❌ [PROCESS ERROR] Uncaught Exception thrown: %s', err.stack || err.message || err);
});

// Import routes
const authRoutes = require('./routes/auth.routes');
const projectRoutes = require('./routes/project.routes');
const vendorRoutes = require('./routes/vendor.routes');
const metaRoutes = require('./routes/meta.routes');
const itemRoutes = require('./routes/item.routes');
const adminRoutes = require('./routes/admin.routes');
const searchRoutes = require('./routes/search.routes');
const ambitosRoutes = require('./routes/ambitos.routes');
const assistantRoutes = require('./routes/assistant.routes');
const feedbackRoutes = require('./routes/feedback.routes');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// HTTP Access Logging (Morgan -> Winston)
app.use(httpLogger);

const isProdOrPre = process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'pre';

// Global Middlewares (FEATURE-43: HSTS en producción/pre)
app.use(helmet({
  contentSecurityPolicy: false,
  hsts: isProdOrPre ? { maxAge: 31536000, includeSubDomains: true } : false
}));

// FEATURE-44: Política estricta de CORS sin comodín '*'
const trustedOrigins = ['https://pmo.dacsa.com', 'https://prepmo.dacsa.com', 'http://localhost:5173', 'http://localhost:5000', 'http://localhost:5100'];
const allowedOrigins = process.env.FRONTEND_URL ? [...new Set([process.env.FRONTEND_URL, ...trustedOrigins])] : trustedOrigins;

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || (origin && origin.endsWith('.azurewebsites.net')) || process.env.NODE_ENV === 'test') {
      return callback(null, true);
    }
    return callback(new Error('Acceso restringido por política de seguridad CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Ambito-Id', 'X-Ambito-Code']
}));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));


// Production: serve frontend static files (before auth to skip JWT)
if (process.env.NODE_ENV === 'production') {
  const fs = require('fs');
  const possiblePaths = [
    path.join(__dirname, '../frontend/dist'),
    path.join(__dirname, 'frontend/dist')
  ];
  const distPath = possiblePaths.find(p => fs.existsSync(p)) || possiblePaths[0];
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/mcp')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Register MCP HTTP/SSE endpoints (Protected by MCP_API_KEY, before global JWT)
const { registerMcpHttpRoutes } = require('./mcp/http');
registerMcpHttpRoutes(app);

// Apply global JWT Authentication Middleware
app.use(verifyToken);

// Apply Maintenance Mode Middleware
app.use(checkMaintenance);

// Apply Scope/Tenant Middleware
app.use(scopeMiddleware);

// Apply Read-Only Protection Middleware (Zero-Trust)
app.use(restrictReadOnly);

// Register API Routes
app.use('/api', authRoutes);
app.use('/api', projectRoutes);
app.use('/api', vendorRoutes);
app.use('/api', metaRoutes);
app.use('/api', itemRoutes);
app.use('/api', adminRoutes);
app.use('/api', ambitosRoutes);
app.use('/api', assistantRoutes);
app.use('/api', feedbackRoutes);
app.use('/api/search', searchRoutes);

// API 404 JSON Handler
app.use('/api/*', (req, res) => {
  res.status(404).json({ 
    error: `HAY UN ERROR EN EL BACKEND (HTTP 404): Ruta de API no encontrada (${req.method} ${req.originalUrl})` 
  });
});

// Global Error Handler Middleware
app.use(errorHandler);


const { ensureSchemaConsistency } = require('./autoSchema');

// Database Initialization and Server Start
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, '0.0.0.0', () => {
    logger.info(`🚀 Server running on port ${PORT} and listening on 0.0.0.0`);
  });

  sequelize.authenticate()
    .then(() => {
      logger.info('✅ Connection to database established successfully. Log directory: %s', logger.logDir);
      return ensureSchemaConsistency(sequelize);
    })
    .then(() => {
      return umzug.up();
    })
    .then((migrations) => {
      if (migrations && migrations.length > 0) {
        logger.info(`✅ Executed ${migrations.length} migrations`);
      } else {
        logger.info('✅ Database is up to date');
      }
      return ensureSchemaConsistency(sequelize);
    })
    .catch(err => {
      const orig = err.original || err.cause || err.parent;
      const origMsg = orig ? ` | Caused by: ${orig.stack || orig.message || orig}` : '';
      logger.error('❌ Error during database initialization: %s%s', err.stack || err.message || err, origMsg);
    });
}

module.exports = app;
