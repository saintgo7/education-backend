/**
 * Rate Limiting Middleware
 * Prevents abuse by limiting requests from a single IP
 */

const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const { redisClient } = require('../utils/redis');
const config = require('../config');
const { RateLimitError } = require('../utils/errors');

/**
 * Custom handler for rate limit exceeded
 */
const rateLimitHandler = (req, res) => {
  throw new RateLimitError('Too many requests from this IP, please try again later.');
};

/**
 * General API rate limiter
 * Limits: 100 requests per 15 minutes per IP
 */
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: rateLimitHandler,
  skip: (req) => {
    // Skip rate limiting for admin users
    return req.user?.role === 'admin';
  },
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:api:',
    }),
  }),
});

/**
 * Strict rate limiter for authentication routes
 * Limits: 5 requests per 15 minutes per IP
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skipSuccessfulRequests: true, // Don't count successful requests
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:auth:',
    }),
  }),
});

/**
 * Rate limiter for password reset
 * Limits: 3 requests per hour per IP
 */
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  message: 'Too many password reset attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:reset:',
    }),
  }),
});

/**
 * Rate limiter for file uploads
 * Limits: 10 uploads per hour per IP
 */
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: 'Too many file uploads, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: (req) => {
    // Skip for admin and moderator
    return ['admin', 'moderator'].includes(req.user?.role);
  },
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:upload:',
    }),
  }),
});

/**
 * Rate limiter for post creation
 * Limits: 10 posts per hour per user
 */
const postCreationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: 'Too many posts created, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  keyGenerator: (req) => {
    // Use user ID instead of IP for authenticated routes
    return req.user?._id?.toString() || req.ip;
  },
  skip: (req) => {
    // Skip for admin and moderator
    return ['admin', 'moderator'].includes(req.user?.role);
  },
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:post:',
    }),
  }),
});

/**
 * Rate limiter for comments
 * Limits: 30 comments per hour per user
 */
const commentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30,
  message: 'Too many comments, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  keyGenerator: (req) => {
    return req.user?._id?.toString() || req.ip;
  },
  skip: (req) => {
    return ['admin', 'moderator'].includes(req.user?.role);
  },
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:comment:',
    }),
  }),
});

/**
 * Rate limiter for search endpoints
 * Limits: 50 searches per 15 minutes per IP
 */
const searchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50,
  message: 'Too many search requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  // Use Redis store if available
  ...(redisClient.isReady && {
    store: new RedisStore({
      client: redisClient,
      prefix: 'rl:search:',
    }),
  }),
});

module.exports = {
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  uploadLimiter,
  postCreationLimiter,
  commentLimiter,
  searchLimiter,
};
