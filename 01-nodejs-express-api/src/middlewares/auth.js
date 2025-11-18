/**
 * Authentication and Authorization Middleware
 * Handles JWT token verification and role-based access control
 */

const jwt = require('jsonwebtoken');
const config = require('../config');
const { User } = require('../models');
const { AuthenticationError, AuthorizationError } = require('../utils/errors');
const asyncHandler = require('./asyncHandler');

/**
 * Verify JWT token and attach user to request
 */
const authenticate = asyncHandler(async (req, res, next) => {
  // Get token from header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthenticationError('No token provided. Please authenticate.');
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix

  try {
    // Verify token
    const decoded = jwt.verify(token, config.jwt.secret);

    // Get user from database
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      throw new AuthenticationError('User not found. Token is invalid.');
    }

    if (!user.isActive) {
      throw new AuthenticationError('Your account has been deactivated.');
    }

    // Attach user to request
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      throw new AuthenticationError('Invalid token. Please authenticate again.');
    }
    if (error.name === 'TokenExpiredError') {
      throw new AuthenticationError('Token has expired. Please login again.');
    }
    throw error;
  }
});

/**
 * Optional authentication - doesn't throw error if no token
 * Useful for public routes that need user info if available
 */
const optionalAuthenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    const user = await User.findById(decoded.userId).select('-password');

    if (user && user.isActive) {
      req.user = user;
    }
  } catch (error) {
    // Silently fail for optional auth
    console.warn('Optional auth failed:', error.message);
  }

  next();
});

/**
 * Check if user has required role
 * @param {...string} allowedRoles - Roles that are allowed to access the route
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw new AuthenticationError('Authentication required.');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AuthorizationError(
        `Access denied. Required role: ${allowedRoles.join(' or ')}`
      );
    }

    next();
  };
};

/**
 * Check if user is the owner of the resource
 * @param {Function} getResourceOwnerId - Function to get owner ID from request
 */
const authorizeOwnership = (getResourceOwnerId) => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw new AuthenticationError('Authentication required.');
    }

    const ownerId = await getResourceOwnerId(req);

    // Admin and moderator can access any resource
    if (['admin', 'moderator'].includes(req.user.role)) {
      return next();
    }

    // Check if user is the owner
    if (ownerId.toString() !== req.user._id.toString()) {
      throw new AuthorizationError('You can only manage your own resources.');
    }

    next();
  });
};

/**
 * Check if user is the author of a post or has admin/moderator role
 */
const authorizePostOwner = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new AuthenticationError('Authentication required.');
  }

  const { Post } = require('../models');
  const post = await Post.findById(req.params.id);

  if (!post) {
    const { NotFoundError } = require('../utils/errors');
    throw new NotFoundError('Post not found');
  }

  // Admin and moderator can manage any post
  if (['admin', 'moderator'].includes(req.user.role)) {
    return next();
  }

  // Check if user is the author
  if (post.author.toString() !== req.user._id.toString()) {
    throw new AuthorizationError('You can only manage your own posts.');
  }

  next();
});

/**
 * Check if user is the author of a comment or has admin/moderator role
 */
const authorizeCommentOwner = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new AuthenticationError('Authentication required.');
  }

  const { Comment } = require('../models');
  const comment = await Comment.findById(req.params.id);

  if (!comment) {
    const { NotFoundError } = require('../utils/errors');
    throw new NotFoundError('Comment not found');
  }

  // Admin and moderator can manage any comment
  if (['admin', 'moderator'].includes(req.user.role)) {
    return next();
  }

  // Check if user is the author
  if (comment.author.toString() !== req.user._id.toString()) {
    throw new AuthorizationError('You can only manage your own comments.');
  }

  next();
});

/**
 * Verify refresh token
 */
const verifyRefreshToken = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AuthenticationError('Refresh token is required.');
  }

  try {
    // Verify token
    const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);

    // Check if refresh token exists in database
    const { RefreshToken } = require('../models');
    const storedToken = await RefreshToken.findOne({
      token: refreshToken,
      user: decoded.userId,
      isRevoked: false,
    });

    if (!storedToken) {
      throw new AuthenticationError('Invalid refresh token.');
    }

    if (storedToken.expiresAt < new Date()) {
      throw new AuthenticationError('Refresh token has expired.');
    }

    // Get user
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      throw new AuthenticationError('User not found or inactive.');
    }

    req.user = user;
    req.refreshToken = storedToken;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      throw new AuthenticationError('Invalid refresh token.');
    }
    if (error.name === 'TokenExpiredError') {
      throw new AuthenticationError('Refresh token has expired.');
    }
    throw error;
  }
});

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize,
  authorizeOwnership,
  authorizePostOwner,
  authorizeCommentOwner,
  verifyRefreshToken,
};
