/**
 * User Routes
 * Handles user profile and management endpoints
 */

const express = require('express');
const router = express.Router();
const { userController } = require('../controllers');
const {
  authenticate,
  authorize,
  uploadAvatar,
  userValidation,
  mongoIdValidation,
  paginationValidation,
  asyncHandler,
  cacheUserProfile,
} = require('../middlewares');

// Public routes
router.get(
  '/search',
  paginationValidation,
  asyncHandler(userController.searchUsers)
);

router.get(
  '/:id',
  mongoIdValidation,
  cacheUserProfile,
  asyncHandler(userController.getUserProfile)
);

router.get(
  '/:id/posts',
  mongoIdValidation,
  paginationValidation,
  asyncHandler(userController.getUserPosts)
);

// Private routes - Current user
router.get(
  '/me/profile',
  authenticate,
  asyncHandler(userController.getMyProfile)
);

router.put(
  '/me',
  authenticate,
  userValidation.updateProfile,
  asyncHandler(userController.updateProfile)
);

router.post(
  '/me/avatar',
  authenticate,
  uploadAvatar,
  asyncHandler(userController.uploadAvatar)
);

router.delete(
  '/me/avatar',
  authenticate,
  asyncHandler(userController.deleteAvatar)
);

router.delete(
  '/me',
  authenticate,
  asyncHandler(userController.deleteAccount)
);

// Admin/Moderator routes
router.get(
  '/',
  authenticate,
  authorize('admin', 'moderator'),
  paginationValidation,
  asyncHandler(userController.getUsers)
);

router.put(
  '/:id/role',
  authenticate,
  authorize('admin'),
  mongoIdValidation,
  asyncHandler(userController.updateUserRole)
);

router.put(
  '/:id/deactivate',
  authenticate,
  authorize('admin'),
  mongoIdValidation,
  asyncHandler(userController.deactivateUser)
);

router.put(
  '/:id/activate',
  authenticate,
  authorize('admin'),
  mongoIdValidation,
  asyncHandler(userController.activateUser)
);

module.exports = router;
