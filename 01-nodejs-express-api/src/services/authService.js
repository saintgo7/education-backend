/**
 * Authentication Service
 * Handles JWT token generation and refresh token management
 */

const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');
const { RefreshToken } = require('../models');
const logger = require('../utils/logger');

/**
 * Generate JWT access token
 * @param {Object} user - User object
 * @returns {string} JWT token
 */
const generateAccessToken = (user) => {
  const payload = {
    userId: user._id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
    issuer: 'blog-api',
    audience: 'blog-app',
  });
};

/**
 * Generate JWT refresh token
 * @param {Object} user - User object
 * @returns {string} JWT refresh token
 */
const generateRefreshToken = (user) => {
  const payload = {
    userId: user._id,
    tokenId: crypto.randomBytes(16).toString('hex'),
  };

  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
    issuer: 'blog-api',
    audience: 'blog-app',
  });
};

/**
 * Store refresh token in database
 * @param {string} userId - User ID
 * @param {string} token - Refresh token
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} Stored refresh token document
 */
const storeRefreshToken = async (userId, token, userAgent, ipAddress) => {
  try {
    // Decode token to get expiration time
    const decoded = jwt.verify(token, config.jwt.refreshSecret);
    const expiresAt = new Date(decoded.exp * 1000);

    // Create refresh token document
    const refreshToken = await RefreshToken.create({
      user: userId,
      token,
      expiresAt,
      userAgent,
      ipAddress,
    });

    logger.info(`Stored refresh token for user ${userId}`);
    return refreshToken;
  } catch (error) {
    logger.error(`Failed to store refresh token: ${error.message}`);
    throw error;
  }
};

/**
 * Revoke refresh token
 * @param {string} token - Refresh token to revoke
 * @returns {Promise<boolean>} True if token was revoked
 */
const revokeRefreshToken = async (token) => {
  try {
    const result = await RefreshToken.findOneAndUpdate(
      { token },
      { isRevoked: true, revokedAt: new Date() }
    );

    if (result) {
      logger.info(`Revoked refresh token: ${token.substring(0, 20)}...`);
      return true;
    }

    return false;
  } catch (error) {
    logger.error(`Failed to revoke refresh token: ${error.message}`);
    throw error;
  }
};

/**
 * Revoke all refresh tokens for a user
 * @param {string} userId - User ID
 * @returns {Promise<number>} Number of tokens revoked
 */
const revokeAllUserTokens = async (userId) => {
  try {
    const result = await RefreshToken.updateMany(
      { user: userId, isRevoked: false },
      { isRevoked: true, revokedAt: new Date() }
    );

    logger.info(`Revoked ${result.modifiedCount} refresh tokens for user ${userId}`);
    return result.modifiedCount;
  } catch (error) {
    logger.error(`Failed to revoke user tokens: ${error.message}`);
    throw error;
  }
};

/**
 * Clean up expired refresh tokens
 * @returns {Promise<number>} Number of tokens deleted
 */
const cleanupExpiredTokens = async () => {
  try {
    const result = await RefreshToken.deleteMany({
      expiresAt: { $lt: new Date() },
    });

    logger.info(`Cleaned up ${result.deletedCount} expired refresh tokens`);
    return result.deletedCount;
  } catch (error) {
    logger.error(`Failed to cleanup expired tokens: ${error.message}`);
    throw error;
  }
};

/**
 * Get all active refresh tokens for a user
 * @param {string} userId - User ID
 * @returns {Promise<Array>} Array of active refresh token documents
 */
const getUserRefreshTokens = async (userId) => {
  try {
    return await RefreshToken.find({
      user: userId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .select('userAgent ipAddress createdAt expiresAt');
  } catch (error) {
    logger.error(`Failed to get user refresh tokens: ${error.message}`);
    throw error;
  }
};

/**
 * Generate password reset token
 * @returns {string} Reset token
 */
const generatePasswordResetToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Hash password reset token
 * @param {string} token - Reset token
 * @returns {string} Hashed token
 */
const hashPasswordResetToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Generate email verification token
 * @returns {string} Verification token
 */
const generateEmailVerificationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Hash email verification token
 * @param {string} token - Verification token
 * @returns {string} Hashed token
 */
const hashEmailVerificationToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Generate both access and refresh tokens
 * @param {Object} user - User object
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} Object containing access and refresh tokens
 */
const generateTokenPair = async (user, userAgent, ipAddress) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Store refresh token
  await storeRefreshToken(user._id, refreshToken, userAgent, ipAddress);

  return {
    accessToken,
    refreshToken,
    expiresIn: config.jwt.expiresIn,
  };
};

/**
 * Verify and decode JWT token
 * @param {string} token - JWT token
 * @param {string} secret - JWT secret
 * @returns {Object} Decoded token payload
 */
const verifyToken = (token, secret = config.jwt.secret) => {
  try {
    return jwt.verify(token, secret);
  } catch (error) {
    throw error;
  }
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  cleanupExpiredTokens,
  getUserRefreshTokens,
  generatePasswordResetToken,
  hashPasswordResetToken,
  generateEmailVerificationToken,
  hashEmailVerificationToken,
  generateTokenPair,
  verifyToken,
};
