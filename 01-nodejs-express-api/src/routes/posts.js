/**
 * Post Routes
 * Handles blog post endpoints
 */

const express = require('express');
const router = express.Router();
const { postController } = require('../controllers');
const {
  authenticate,
  optionalAuthenticate,
  authorize,
  authorizePostOwner,
  uploadPostCover,
  postValidation,
  mongoIdValidation,
  paginationValidation,
  asyncHandler,
  cachePostsList,
  cachePost,
  postCreationLimiter,
  searchLimiter,
  invalidateRelatedCaches,
} = require('../middlewares');

// Public routes
router.get(
  '/featured',
  asyncHandler(postController.getFeaturedPosts)
);

router.get(
  '/trending',
  asyncHandler(postController.getTrendingPosts)
);

router.get(
  '/category/:categoryId',
  mongoIdValidation,
  paginationValidation,
  asyncHandler(postController.getPostsByCategory)
);

router.get(
  '/tag/:tagId',
  mongoIdValidation,
  paginationValidation,
  asyncHandler(postController.getPostsByTag)
);

router.get(
  '/',
  postValidation.getAll,
  cachePostsList,
  asyncHandler(postController.getPosts)
);

router.get(
  '/:id',
  optionalAuthenticate,
  cachePost,
  asyncHandler(postController.getPost)
);

// Private routes
router.post(
  '/',
  authenticate,
  authorize('author', 'moderator', 'admin'),
  postCreationLimiter,
  uploadPostCover,
  postValidation.create,
  invalidateRelatedCaches('posts:*', 'cache:/api/v1/posts*'),
  asyncHandler(postController.createPost)
);

router.put(
  '/:id',
  authenticate,
  authorizePostOwner,
  uploadPostCover,
  postValidation.update,
  invalidateRelatedCaches('posts:*', 'cache:/api/v1/posts*'),
  asyncHandler(postController.updatePost)
);

router.delete(
  '/:id',
  authenticate,
  authorizePostOwner,
  invalidateRelatedCaches('posts:*', 'cache:/api/v1/posts*', 'comments:*'),
  asyncHandler(postController.deletePost)
);

router.put(
  '/:id/publish',
  authenticate,
  authorizePostOwner,
  invalidateRelatedCaches('posts:*', 'cache:/api/v1/posts*'),
  asyncHandler(postController.publishPost)
);

router.post(
  '/:id/like',
  authenticate,
  mongoIdValidation,
  asyncHandler(postController.toggleLike)
);

module.exports = router;
