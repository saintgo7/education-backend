/**
 * Comment Routes
 * Handles comment endpoints
 */

const express = require('express');
const router = express.Router();
const { commentController } = require('../controllers');
const {
  authenticate,
  optionalAuthenticate,
  authorizeCommentOwner,
  commentValidation,
  mongoIdValidation,
  paginationValidation,
  asyncHandler,
  cacheComments,
  commentLimiter,
  invalidateRelatedCaches,
} = require('../middlewares');

// Get comments for a post
router.get(
  '/post/:postId',
  optionalAuthenticate,
  paginationValidation,
  cacheComments,
  asyncHandler(commentController.getPostComments)
);

// Get single comment
router.get(
  '/:id',
  optionalAuthenticate,
  mongoIdValidation,
  asyncHandler(commentController.getComment)
);

// Get replies for a comment
router.get(
  '/:id/replies',
  optionalAuthenticate,
  mongoIdValidation,
  paginationValidation,
  asyncHandler(commentController.getCommentReplies)
);

// Get user's comments
router.get(
  '/user/:userId',
  mongoIdValidation,
  paginationValidation,
  asyncHandler(commentController.getUserComments)
);

// Create comment
router.post(
  '/post/:postId',
  authenticate,
  commentLimiter,
  commentValidation.create,
  invalidateRelatedCaches('comments:*', 'cache:/api/v1/posts/*/comments*'),
  asyncHandler(commentController.createComment)
);

// Update comment
router.put(
  '/:id',
  authenticate,
  authorizeCommentOwner,
  commentValidation.update,
  invalidateRelatedCaches('comments:*', 'cache:/api/v1/posts/*/comments*'),
  asyncHandler(commentController.updateComment)
);

// Delete comment
router.delete(
  '/:id',
  authenticate,
  authorizeCommentOwner,
  invalidateRelatedCaches('comments:*', 'cache:/api/v1/posts/*/comments*'),
  asyncHandler(commentController.deleteComment)
);

// Like/Unlike comment
router.post(
  '/:id/like',
  authenticate,
  mongoIdValidation,
  asyncHandler(commentController.toggleLike)
);

module.exports = router;
