const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const swaggerSpec = require('./config/swagger');
const authenticate = require('./middleware/auth');
const { sanitizeBody, notFound, errorHandler } = require('./middleware/error');
const ApiError = require('./utils/ApiError');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const projectRoutes = require('./routes/project.routes');
const testCaseRoutes = require('./routes/testCase.routes');
const suiteRoutes = require('./routes/suite.routes');
const executionRoutes = require('./routes/execution.routes');
const defectRoutes = require('./routes/defect.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const healthController = require('./controllers/health.controller');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

const allowedOrigins = env.CLIENT_URL.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new ApiError(403, 'CORS_FORBIDDEN', 'Origin is not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);

// 1 MB JSON limit protects against oversized payloads
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

if (!env.isTest) {
  app.use(morgan(env.isProd ? 'combined' : 'dev'));
}

app.use(sanitizeBody);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'TCM API docs' }));
app.use('/api/health', healthController.health);

app.use('/api/auth', authRoutes);
app.use('/api/users', authenticate, userRoutes);
app.use('/api/projects', authenticate, projectRoutes);
app.use('/api/testcases', authenticate, testCaseRoutes);
app.use('/api/suites', authenticate, suiteRoutes);
app.use('/api/testexecutions', authenticate, executionRoutes);
app.use('/api/defects', authenticate, defectRoutes);
app.use('/api/analytics', authenticate, analyticsRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
