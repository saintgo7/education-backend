/**
 * Server Entry Point
 * Starts the Express server and handles graceful shutdown
 */

const { app, initializeConnections } = require('./app');
const config = require('./config');
const logger = require('./utils/logger');
const {
  handleUncaughtException,
  handleUnhandledRejection,
} = require('./middlewares/errorHandler');
const { disconnectDB } = require('./database/connection');
const { disconnectRedis } = require('./utils/redis');

// Handle uncaught exceptions
handleUncaughtException();

// Server instance
let server;

/**
 * Start the server
 */
const startServer = async () => {
  try {
    // Initialize database and Redis connections
    await initializeConnections();

    // Start Express server
    server = app.listen(config.port, () => {
      logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Blog API Server is running!                         ║
║                                                           ║
║   Environment: ${config.env.padEnd(43)}║
║   Port: ${config.port.toString().padEnd(49)}║
║   API: http://localhost:${config.port}/api/${config.apiVersion.padEnd(19)}║
║   Docs: http://localhost:${config.port}/api-docs${' '.repeat(22)}║
║   Health: http://localhost:${config.port}/health${' '.repeat(22)}║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });

    // Handle unhandled promise rejections
    handleUnhandledRejection(server);
  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

/**
 * Graceful shutdown
 */
const gracefulShutdown = async (signal) => {
  logger.info(`${signal} signal received. Starting graceful shutdown...`);

  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed');

      try {
        // Close database connection
        await disconnectDB();
        logger.info('MongoDB connection closed');

        // Close Redis connection
        await disconnectRedis();
        logger.info('Redis connection closed');

        logger.info('Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        logger.error(`Error during shutdown: ${error.message}`);
        process.exit(1);
      }
    });

    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown due to timeout');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

/**
 * Handle shutdown signals
 */
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

/**
 * Handle process exit
 */
process.on('exit', (code) => {
  logger.info(`Process exiting with code: ${code}`);
});

// Start the server
startServer();

module.exports = { server };
