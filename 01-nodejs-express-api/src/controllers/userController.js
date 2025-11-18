/**
 * User Controller
 * Handles user profile and management operations
 */

const { User, Post } = require('../models');
const ApiResponse = require('../utils/response');
const { paginate } = require('../utils/pagination');
const {
  NotFoundError,
  ConflictError,
  AuthorizationError,
} = require('../utils/errors');
const { deleteFile } = require('../middlewares/upload');
const logger = require('../utils/logger');

/**
 * @desc    Get user profile by ID
 * @route   GET /api/v1/users/:id
 * @access  Public
 */
const getUserProfile = async (req, res) => {
  const user = await User.findById(req.params.id)
    .populate('postsCount')
    .select('-password');

  if (!user) {
    throw new NotFoundError('User not found');
  }

  // Get user's published posts count
  const publishedPostsCount = await Post.countDocuments({
    author: user._id,
    status: 'published',
  });

  return ApiResponse.success(
    res,
    {
      user: {
        ...user.toJSON(),
        publishedPostsCount,
      },
    },
    'User profile retrieved successfully'
  );
};

/**
 * @desc    Get current user profile
 * @route   GET /api/v1/users/me
 * @access  Private
 */
const getMyProfile = async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate('postsCount')
    .select('-password');

  return ApiResponse.success(res, { user }, 'Profile retrieved successfully');
};

/**
 * @desc    Update user profile
 * @route   PUT /api/v1/users/me
 * @access  Private
 */
const updateProfile = async (req, res) => {
  const {
    username,
    email,
    firstName,
    lastName,
    bio,
    socialLinks,
    preferences,
  } = req.body;

  const user = await User.findById(req.user._id);

  // Check if username or email is already taken by another user
  if (username && username !== user.username) {
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      throw new ConflictError('Username already taken');
    }
    user.username = username;
  }

  if (email && email !== user.email) {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new ConflictError('Email already in use');
    }
    user.email = email;
    user.isEmailVerified = false; // Reset email verification
  }

  // Update fields
  if (firstName !== undefined) user.firstName = firstName;
  if (lastName !== undefined) user.lastName = lastName;
  if (bio !== undefined) user.bio = bio;
  if (socialLinks) user.socialLinks = { ...user.socialLinks, ...socialLinks };
  if (preferences) user.preferences = { ...user.preferences, ...preferences };

  await user.save();

  logger.info(`User profile updated: ${user.email}`);

  return ApiResponse.success(
    res,
    { user },
    'Profile updated successfully'
  );
};

/**
 * @desc    Upload user avatar
 * @route   POST /api/v1/users/me/avatar
 * @access  Private
 */
const uploadAvatar = async (req, res) => {
  if (!req.uploadedFile) {
    throw new ValidationError('No file uploaded');
  }

  const user = await User.findById(req.user._id);

  // Delete old avatar if exists
  if (user.avatar) {
    await deleteFile(user.avatar);
  }

  // Update avatar path
  user.avatar = req.uploadedFile.path;
  await user.save({ validateBeforeSave: false });

  logger.info(`Avatar uploaded for user: ${user.email}`);

  return ApiResponse.success(
    res,
    {
      avatar: {
        url: req.uploadedFile.url,
        path: req.uploadedFile.path,
      },
    },
    'Avatar uploaded successfully'
  );
};

/**
 * @desc    Delete user avatar
 * @route   DELETE /api/v1/users/me/avatar
 * @access  Private
 */
const deleteAvatar = async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user.avatar) {
    throw new NotFoundError('No avatar to delete');
  }

  // Delete avatar file
  await deleteFile(user.avatar);

  // Remove avatar from user
  user.avatar = null;
  await user.save({ validateBeforeSave: false });

  logger.info(`Avatar deleted for user: ${user.email}`);

  return ApiResponse.success(res, null, 'Avatar deleted successfully');
};

/**
 * @desc    Get all users (with filters and pagination)
 * @route   GET /api/v1/users
 * @access  Private (Admin/Moderator)
 */
const getUsers = async (req, res) => {
  const { search, role, isActive, sort } = req.query;

  // Build query
  const query = {};

  if (search) {
    query.$or = [
      { username: { $regex: search, $options: 'i' } },
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  if (role) {
    query.role = role;
  }

  if (isActive !== undefined) {
    query.isActive = isActive === 'true';
  }

  // Build sort
  let sortOption = { createdAt: -1 };
  if (sort === 'oldest') {
    sortOption = { createdAt: 1 };
  } else if (sort === 'username') {
    sortOption = { username: 1 };
  } else if (sort === 'email') {
    sortOption = { email: 1 };
  }

  // Paginate
  const result = await paginate(
    User,
    query,
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: sortOption,
      select: '-password',
      populate: 'postsCount',
    }
  );

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Users retrieved successfully'
  );
};

/**
 * @desc    Update user role (Admin only)
 * @route   PUT /api/v1/users/:id/role
 * @access  Private (Admin)
 */
const updateUserRole = async (req, res) => {
  const { role } = req.body;

  const user = await User.findById(req.params.id);

  if (!user) {
    throw new NotFoundError('User not found');
  }

  // Prevent changing own role
  if (user._id.toString() === req.user._id.toString()) {
    throw new AuthorizationError('You cannot change your own role');
  }

  user.role = role;
  await user.save();

  logger.info(`User role updated: ${user.email} to ${role} by ${req.user.email}`);

  return ApiResponse.success(
    res,
    { user },
    'User role updated successfully'
  );
};

/**
 * @desc    Deactivate user account (Admin only)
 * @route   PUT /api/v1/users/:id/deactivate
 * @access  Private (Admin)
 */
const deactivateUser = async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new NotFoundError('User not found');
  }

  // Prevent deactivating own account
  if (user._id.toString() === req.user._id.toString()) {
    throw new AuthorizationError('You cannot deactivate your own account');
  }

  user.isActive = false;
  await user.save({ validateBeforeSave: false });

  // Revoke all refresh tokens
  const { authService } = require('../services');
  await authService.revokeAllUserTokens(user._id);

  logger.info(`User deactivated: ${user.email} by ${req.user.email}`);

  return ApiResponse.success(res, null, 'User deactivated successfully');
};

/**
 * @desc    Activate user account (Admin only)
 * @route   PUT /api/v1/users/:id/activate
 * @access  Private (Admin)
 */
const activateUser = async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new NotFoundError('User not found');
  }

  user.isActive = true;
  await user.save({ validateBeforeSave: false });

  logger.info(`User activated: ${user.email} by ${req.user.email}`);

  return ApiResponse.success(res, null, 'User activated successfully');
};

/**
 * @desc    Delete user account
 * @route   DELETE /api/v1/users/me
 * @access  Private
 */
const deleteAccount = async (req, res) => {
  const user = await User.findById(req.user._id);

  // Delete user's avatar
  if (user.avatar) {
    await deleteFile(user.avatar);
  }

  // Delete user's posts and related data (cascade)
  // Note: In production, consider soft delete or archiving
  await Post.deleteMany({ author: user._id });

  // Delete user
  await User.findByIdAndDelete(user._id);

  // Revoke all refresh tokens
  const { authService } = require('../services');
  await authService.revokeAllUserTokens(user._id);

  logger.info(`User account deleted: ${user.email}`);

  return ApiResponse.success(res, null, 'Account deleted successfully');
};

/**
 * @desc    Get user's posts
 * @route   GET /api/v1/users/:id/posts
 * @access  Public
 */
const getUserPosts = async (req, res) => {
  const userId = req.params.id;

  // Check if user exists
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }

  // Build query - only show published posts unless viewing own profile
  const query = { author: userId };
  if (!req.user || req.user._id.toString() !== userId) {
    query.status = 'published';
  }

  // Build sort
  let sortOption = { createdAt: -1 };
  if (req.query.sort === 'oldest') {
    sortOption = { createdAt: 1 };
  } else if (req.query.sort === 'popular') {
    sortOption = { viewCount: -1 };
  }

  // Paginate
  const result = await paginate(
    Post,
    query,
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: sortOption,
      populate: [
        { path: 'categories', select: 'name slug' },
        { path: 'tags', select: 'name slug' },
      ],
    }
  );

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'User posts retrieved successfully'
  );
};

/**
 * @desc    Search users
 * @route   GET /api/v1/users/search
 * @access  Public
 */
const searchUsers = async (req, res) => {
  const { q } = req.query;

  if (!q || q.length < 2) {
    throw new ValidationError('Search term must be at least 2 characters');
  }

  const users = await User.searchUsers(q, {
    limit: 20,
    select: 'username firstName lastName avatar bio',
  });

  return ApiResponse.success(
    res,
    { users },
    'Search results retrieved successfully'
  );
};

module.exports = {
  getUserProfile,
  getMyProfile,
  updateProfile,
  uploadAvatar,
  deleteAvatar,
  getUsers,
  updateUserRole,
  deactivateUser,
  activateUser,
  deleteAccount,
  getUserPosts,
  searchUsers,
};
