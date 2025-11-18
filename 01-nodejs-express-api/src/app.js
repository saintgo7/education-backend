/**
 * Express Application Configuration
 * Main application setup with middlewares, security, and routes
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const swaggerUi = require('swagger-ui-express');
const path = require('path');

const config = require('./config');
const { connectDB } = require('./database/connection');
const { connectRedis } = require('./utils/redis');
const logger = require('./utils/logger');
const swaggerSpec = require('./docs/swagger');
const routes = require('./routes');
const {
  errorHandler,
  notFound,
  apiLimiter,
} = require('./middlewares');

// Create Express app
const app = express();

/**
 * Security Middleware
 */
// Set security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));

// Enable CORS
app.use(cors(config.cors));

// Sanitize data against NoSQL injection
app.use(mongoSanitize({
  replaceWith: '_',
}));

/**
 * Body Parser Middleware
 */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * Response Compression
 */
app.use(compression());

/**
 * Static Files
 */
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

/**
 * Request Logging
 */
if (config.env === 'development') {
  app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    next();
  });
}

/**
 * API Documentation
 */
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Blog API Documentation',
  customCss: '.swagger-ui .topbar { display: none }',
}));

/**
 * Health Check Endpoint
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.env,
  });
});

/**
 * API Rate Limiting
 */
app.use(`/api/${config.apiVersion}`, apiLimiter);

/**
 * API Routes
 */
app.use(`/api/${config.apiVersion}`, routes);

/**
 * Root Endpoint
 */
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to Blog API',
    version: '1.0.0',
    documentation: '/api-docs',
    health: '/health',
    api: `/api/${config.apiVersion}`,
  });
});

/**
 * 404 Handler
 */
app.use(notFound);

/**
 * Global Error Handler
 */
app.use(errorHandler);

/**
 * Initialize Database and Redis Connections
 */
const initializeConnections = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    logger.info('MongoDB connected successfully');

    // Connect to Redis
    await connectRedis();
    logger.info('Redis connected successfully');
  } catch (error) {
    logger.error(`Failed to initialize connections: ${error.message}`);
    throw error;
  }
};

module.exports = { app, initializeConnections };
