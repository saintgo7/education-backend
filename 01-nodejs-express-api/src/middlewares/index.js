/**
 * Middleware Index
 * Central export for all middleware modules
 */

const asyncHandler = require('./asyncHandler');
const {
  authenticate,
  optionalAuthenticate,
  authorize,
  authorizeOwnership,
  authorizePostOwner,
  authorizeCommentOwner,
  verifyRefreshToken,
} = require('./auth');
const {
  validate,
  userValidation,
  postValidation,
  commentValidation,
  categoryValidation,
  tagValidation,
  mongoIdValidation,
  paginationValidation,
} = require('./validator');
const {
  errorHandler,
  notFound,
  handleUnhandledRejection,
  handleUncaughtException,
} = require('./errorHandler');
const {
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  uploadLimiter,
  postCreationLimiter,
  commentLimiter,
  searchLimiter,
} = require('./rateLimiter');
const {
  upload,
  uploadSingleImage,
  uploadMultipleImages,
  uploadAvatar,
  uploadPostCover,
  uploadPostImages,
  processImage,
  deleteFile,
  deleteFiles,
} = require('./upload');
const {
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
} = require('./cache');

module.exports = {
  // Async handler
  asyncHandler,

  // Authentication & Authorization
  authenticate,
  optionalAuthenticate,
  authorize,
  authorizeOwnership,
  authorizePostOwner,
  authorizeCommentOwner,
  verifyRefreshToken,

  // Validation
  validate,
  userValidation,
  postValidation,
  commentValidation,
  categoryValidation,
  tagValidation,
  mongoIdValidation,
  paginationValidation,

  // Error handling
  errorHandler,
  notFound,
  handleUnhandledRejection,
  handleUncaughtException,

  // Rate limiting
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  uploadLimiter,
  postCreationLimiter,
  commentLimiter,
  searchLimiter,

  // File upload
  upload,
  uploadSingleImage,
  uploadMultipleImages,
  uploadAvatar,
  uploadPostCover,
  uploadPostImages,
  processImage,
  deleteFile,
  deleteFiles,

  // Caching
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
