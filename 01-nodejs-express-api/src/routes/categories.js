/**
 * Category Routes
 * Handles category endpoints
 */

const express = require('express');
const router = express.Router();
const { categoryController } = require('../controllers');
const {
  authenticate,
  authorize,
  categoryValidation,
  mongoIdValidation,
  asyncHandler,
  cacheCategories,
  invalidateRelatedCaches,
} = require('../middlewares');

// Public routes
router.get(
  '/tree',
  cacheCategories,
  asyncHandler(categoryController.getCategoryTree)
);

router.get(
  '/:id/stats',
  mongoIdValidation,
  asyncHandler(categoryController.getCategoryStats)
);

router.get(
  '/:id',
  mongoIdValidation,
  cacheCategories,
  asyncHandler(categoryController.getCategory)
);

router.get(
  '/',
  cacheCategories,
  asyncHandler(categoryController.getCategories)
);

// Private routes - Admin/Moderator
router.post(
  '/',
  authenticate,
  authorize('admin', 'moderator'),
  categoryValidation.create,
  invalidateRelatedCaches('categories:*', 'cache:/api/v1/categories*'),
  asyncHandler(categoryController.createCategory)
);

router.put(
  '/:id',
  authenticate,
  authorize('admin', 'moderator'),
  mongoIdValidation,
  categoryValidation.update,
  invalidateRelatedCaches('categories:*', 'cache:/api/v1/categories*'),
  asyncHandler(categoryController.updateCategory)
);

router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  mongoIdValidation,
  invalidateRelatedCaches('categories:*', 'cache:/api/v1/categories*'),
  asyncHandler(categoryController.deleteCategory)
);

router.put(
  '/reorder',
  authenticate,
  authorize('admin', 'moderator'),
  invalidateRelatedCaches('categories:*', 'cache:/api/v1/categories*'),
  asyncHandler(categoryController.reorderCategories)
);

module.exports = router;
