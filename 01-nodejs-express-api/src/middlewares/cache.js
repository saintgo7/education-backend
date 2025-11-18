/**
 * Redis Caching Middleware
 * Implements caching for frequently accessed data
 */

const { redisClient } = require('../utils/redis');
const logger = require('../utils/logger');
const config = require('../config');

/**
 * Generate cache key from request
 * @param {Object} req - Express request object
 * @param {string} prefix - Cache key prefix
 * @returns {string} Cache key
 */
const generateCacheKey = (req, prefix = 'cache') => {
  const userId = req.user?._id || 'anonymous';
  const path = req.originalUrl || req.url;
  const query = JSON.stringify(req.query);
  return `${prefix}:${path}:${query}:${userId}`;
};

/**
 * Cache middleware factory
 * @param {Object} options - Cache options
 * @param {number} options.ttl - Time to live in seconds (default: 3600)
 * @param {string} options.prefix - Cache key prefix (default: 'cache')
 * @param {Function} options.condition - Function to determine if response should be cached
 * @returns {Function} Express middleware
 */
const cache = (options = {}) => {
  const {
    ttl = config.redis.ttl,
    prefix = 'cache',
    condition = () => true,
  } = options;

  return async (req, res, next) => {
    // Skip cache if Redis is not ready
    if (!redisClient.isReady) {
      return next();
    }

    // Skip cache for non-GET requests
    if (req.method !== 'GET') {
      return next();
    }

    const cacheKey = generateCacheKey(req, prefix);

    try {
      // Try to get cached data
      const cachedData = await redisClient.get(cacheKey);

      if (cachedData) {
        logger.info(`Cache hit for key: ${cacheKey}`);
        return res.json(JSON.parse(cachedData));
      }

      // Cache miss - store original res.json
      const originalJson = res.json.bind(res);

      // Override res.json to cache response
      res.json = function (data) {
        // Only cache if condition is met
        if (condition(data, req, res)) {
          redisClient
            .setEx(cacheKey, ttl, JSON.stringify(data))
            .then(() => {
              logger.info(`Cached data for key: ${cacheKey}`);
            })
            .catch((error) => {
              logger.error(`Failed to cache data: ${error.message}`);
            });
        }

        // Call original json method
        return originalJson(data);
      };

      next();
    } catch (error) {
      logger.error(`Cache error: ${error.message}`);
      next();
    }
  };
};

/**
 * Invalidate cache by pattern
 * @param {string} pattern - Redis key pattern (e.g., 'cache:posts:*')
 */
const invalidateCache = async (pattern) => {
  if (!redisClient.isReady) {
    return;
  }

  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
      logger.info(`Invalidated ${keys.length} cache keys matching pattern: ${pattern}`);
    }
  } catch (error) {
    logger.error(`Failed to invalidate cache: ${error.message}`);
  }
};

/**
 * Invalidate cache by exact key
 * @param {string} key - Cache key
 */
const invalidateCacheKey = async (key) => {
  if (!redisClient.isReady) {
    return;
  }

  try {
    await redisClient.del(key);
    logger.info(`Invalidated cache key: ${key}`);
  } catch (error) {
    logger.error(`Failed to invalidate cache key: ${error.message}`);
  }
};

/**
 * Clear all cache
 */
const clearCache = async () => {
  if (!redisClient.isReady) {
    return;
  }

  try {
    await redisClient.flushDb();
    logger.info('Cleared all cache');
  } catch (error) {
    logger.error(`Failed to clear cache: ${error.message}`);
  }
};

/**
 * Cache middleware for posts list
 */
const cachePostsList = cache({
  ttl: 300, // 5 minutes
  prefix: 'posts:list',
  condition: (data) => data?.success === true,
});

/**
 * Cache middleware for single post
 */
const cachePost = cache({
  ttl: 600, // 10 minutes
  prefix: 'posts:single',
  condition: (data) => data?.success === true,
});

/**
 * Cache middleware for user profile
 */
const cacheUserProfile = cache({
  ttl: 600, // 10 minutes
  prefix: 'users:profile',
  condition: (data) => data?.success === true,
});

/**
 * Cache middleware for categories
 */
const cacheCategories = cache({
  ttl: 3600, // 1 hour
  prefix: 'categories',
  condition: (data) => data?.success === true,
});

/**
 * Cache middleware for tags
 */
const cacheTags = cache({
  ttl: 3600, // 1 hour
  prefix: 'tags',
  condition: (data) => data?.success === true,
});

/**
 * Cache middleware for comments
 */
const cacheComments = cache({
  ttl: 300, // 5 minutes
  prefix: 'comments',
  condition: (data) => data?.success === true,
});

/**
 * Middleware to invalidate related caches after mutation
 */
const invalidateRelatedCaches = (...patterns) => {
  return async (req, res, next) => {
    // Store original response methods
    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    // Override response methods to invalidate cache after successful response
    const invalidateCaches = async () => {
      for (const pattern of patterns) {
        await invalidateCache(pattern);
      }
    };

    res.json = function (data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        invalidateCaches();
      }
      return originalJson(data);
    };

    res.send = function (data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        invalidateCaches();
      }
      return originalSend(data);
    };

    next();
  };
};

module.exports = {
  cache,
  generateCacheKey,
  invalidateCache,
  invalidateCacheKey,
  clearCache,
  cachePostsList,
  cachePost,
  cacheUserProfile,
  cacheCategories,
  cacheTags,
  cacheComments,
  invalidateRelatedCaches,
};
