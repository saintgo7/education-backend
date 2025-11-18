/**
 * Authentication Controller
 * Handles user authentication and authorization operations
 */

const { User } = require('../models');
const { authService, emailService } = require('../services');
const ApiResponse = require('../utils/response');
const {
  AuthenticationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} = require('../utils/errors');
const logger = require('../utils/logger');

/**
 * @desc    Register new user
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
const register = async (req, res) => {
  const { username, email, password, firstName, lastName } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({
    $or: [{ email }, { username }],
  });

  if (existingUser) {
    if (existingUser.email === email) {
      throw new ConflictError('Email already in use');
    }
    if (existingUser.username === username) {
      throw new ConflictError('Username already taken');
    }
  }

  // Create user
  const user = await User.create({
    username,
    email,
    password,
    firstName,
    lastName,
  });

  // Generate tokens
  const tokens = await authService.generateTokenPair(
    user,
    req.headers['user-agent'],
    req.ip
  );

  // Send welcome email (non-blocking)
  emailService.sendWelcomeEmail(user).catch((error) => {
    logger.error(`Failed to send welcome email: ${error.message}`);
  });

  logger.info(`New user registered: ${user.email}`);

  return ApiResponse.created(
    res,
    {
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      tokens,
    },
    'Registration successful'
  );
};

/**
 * @desc    Login user
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
const login = async (req, res) => {
  const { identifier, password } = req.body;

  // Find user by email or username
  const user = await User.findByCredentials(identifier);

  if (!user) {
    throw new AuthenticationError('Invalid credentials');
  }

  // Check if account is locked
  if (user.isLocked()) {
    throw new AuthenticationError(
      'Account is locked due to too many failed login attempts. Please try again later.'
    );
  }

  // Check password
  const isPasswordValid = await user.comparePassword(password);

  if (!isPasswordValid) {
    // Increment login attempts
    await user.incLoginAttempts();
    throw new AuthenticationError('Invalid credentials');
  }

  // Check if account is active
  if (!user.isActive) {
    throw new AuthenticationError('Account is deactivated. Please contact support.');
  }

  // Reset login attempts on successful login
  await user.resetLoginAttempts();

  // Update last login
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  // Generate tokens
  const tokens = await authService.generateTokenPair(
    user,
    req.headers['user-agent'],
    req.ip
  );

  logger.info(`User logged in: ${user.email}`);

  return ApiResponse.success(
    res,
    {
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        avatar: user.avatar,
      },
      tokens,
    },
    'Login successful'
  );
};

/**
 * @desc    Logout user
 * @route   POST /api/v1/auth/logout
 * @access  Private
 */
const logout = async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    await authService.revokeRefreshToken(refreshToken);
  }

  logger.info(`User logged out: ${req.user.email}`);

  return ApiResponse.success(res, null, 'Logout successful');
};

/**
 * @desc    Refresh access token
 * @route   POST /api/v1/auth/refresh
 * @access  Public (requires refresh token)
 */
const refreshToken = async (req, res) => {
  const user = req.user; // Attached by verifyRefreshToken middleware
  const oldRefreshToken = req.refreshToken;

  // Revoke old refresh token
  await authService.revokeRefreshToken(oldRefreshToken.token);

  // Generate new tokens
  const tokens = await authService.generateTokenPair(
    user,
    req.headers['user-agent'],
    req.ip
  );

  logger.info(`Token refreshed for user: ${user.email}`);

  return ApiResponse.success(
    res,
    { tokens },
    'Token refreshed successfully'
  );
};

/**
 * @desc    Get current user
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
const getCurrentUser = async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate('postsCount')
    .select('-password');

  return ApiResponse.success(res, { user }, 'User retrieved successfully');
};

/**
 * @desc    Forgot password - send reset email
 * @route   POST /api/v1/auth/forgot-password
 * @access  Public
 */
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email }).select(
    '+passwordResetToken +passwordResetExpires'
  );

  if (!user) {
    // Don't reveal if email exists or not for security
    return ApiResponse.success(
      res,
      null,
      'If that email exists, a password reset link has been sent'
    );
  }

  // Generate reset token
  const resetToken = authService.generatePasswordResetToken();
  const hashedToken = authService.hashPasswordResetToken(resetToken);

  // Save token to user
  user.passwordResetToken = hashedToken;
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await user.save({ validateBeforeSave: false });

  // Send reset email
  try {
    await emailService.sendPasswordResetEmail(user, resetToken);
    logger.info(`Password reset email sent to: ${user.email}`);
  } catch (error) {
    // Clear reset token if email fails
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });

    logger.error(`Failed to send password reset email: ${error.message}`);
    throw new Error('Failed to send password reset email. Please try again.');
  }

  return ApiResponse.success(
    res,
    null,
    'Password reset link has been sent to your email'
  );
};

/**
 * @desc    Reset password with token
 * @route   POST /api/v1/auth/reset-password
 * @access  Public
 */
const resetPassword = async (req, res) => {
  const { token, password } = req.body;

  // Hash token to compare with stored hash
  const hashedToken = authService.hashPasswordResetToken(token);

  // Find user with valid token
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new ValidationError('Invalid or expired reset token');
  }

  // Update password
  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  // Revoke all existing refresh tokens for security
  await authService.revokeAllUserTokens(user._id);

  // Send confirmation email
  emailService.sendPasswordChangedEmail(user).catch((error) => {
    logger.error(`Failed to send password changed email: ${error.message}`);
  });

  logger.info(`Password reset for user: ${user.email}`);

  return ApiResponse.success(res, null, 'Password reset successful. Please login with your new password.');
};

/**
 * @desc    Change password (for logged in users)
 * @route   POST /api/v1/auth/change-password
 * @access  Private
 */
const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // Get user with password
  const user = await User.findById(req.user._id).select('+password');

  // Verify current password
  const isPasswordValid = await user.comparePassword(currentPassword);

  if (!isPasswordValid) {
    throw new AuthenticationError('Current password is incorrect');
  }

  // Update password
  user.password = newPassword;
  await user.save();

  // Revoke all existing refresh tokens for security
  await authService.revokeAllUserTokens(user._id);

  // Send confirmation email
  emailService.sendPasswordChangedEmail(user).catch((error) => {
    logger.error(`Failed to send password changed email: ${error.message}`);
  });

  logger.info(`Password changed for user: ${user.email}`);

  return ApiResponse.success(res, null, 'Password changed successfully. Please login again.');
};

/**
 * @desc    Logout from all devices (revoke all refresh tokens)
 * @route   POST /api/v1/auth/logout-all
 * @access  Private
 */
const logoutAll = async (req, res) => {
  const count = await authService.revokeAllUserTokens(req.user._id);

  logger.info(`User logged out from all devices: ${req.user.email}`);

  return ApiResponse.success(
    res,
    { revokedTokens: count },
    'Logged out from all devices successfully'
  );
};

/**
 * @desc    Get all active sessions (refresh tokens)
 * @route   GET /api/v1/auth/sessions
 * @access  Private
 */
const getSessions = async (req, res) => {
  const sessions = await authService.getUserRefreshTokens(req.user._id);

  return ApiResponse.success(
    res,
    { sessions },
    'Sessions retrieved successfully'
  );
};

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  getCurrentUser,
  forgotPassword,
  resetPassword,
  changePassword,
  logoutAll,
  getSessions,
};
