/**
 * Tag Routes
 * Handles tag endpoints
 */

const express = require('express');
const router = express.Router();
const { tagController } = require('../controllers');
const {
  authenticate,
  authorize,
  tagValidation,
  mongoIdValidation,
  paginationValidation,
  asyncHandler,
  cacheTags,
  invalidateRelatedCaches,
} = require('../middlewares');

// Public routes
router.get(
  '/popular',
  cacheTags,
  asyncHandler(tagController.getPopularTags)
);

router.get(
  '/search',
  paginationValidation,
  asyncHandler(tagController.searchTags)
);

router.get(
  '/:id/stats',
  mongoIdValidation,
  asyncHandler(tagController.getTagStats)
);

router.get(
  '/:id',
  mongoIdValidation,
  cacheTags,
  asyncHandler(tagController.getTag)
);

router.get(
  '/',
  paginationValidation,
  cacheTags,
  asyncHandler(tagController.getTags)
);

// Private routes
router.post(
  '/',
  authenticate,
  authorize('author', 'moderator', 'admin'),
  tagValidation.create,
  invalidateRelatedCaches('tags:*', 'cache:/api/v1/tags*'),
  asyncHandler(tagController.createTag)
);

router.put(
  '/:id',
  authenticate,
  authorize('admin', 'moderator'),
  mongoIdValidation,
  tagValidation.update,
  invalidateRelatedCaches('tags:*', 'cache:/api/v1/tags*'),
  asyncHandler(tagController.updateTag)
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  mongoIdValidation,
  invalidateRelatedCaches('tags:*', 'cache:/api/v1/tags*'),
  asyncHandler(tagController.deleteTag)
);

router.post(
  '/:id/merge',
  authenticate,
  authorize('admin'),
  mongoIdValidation,
  invalidateRelatedCaches('tags:*', 'cache:/api/v1/tags*', 'posts:*'),
  asyncHandler(tagController.mergeTags)
);

module.exports = router;
