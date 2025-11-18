const mongoose = require('mongoose');

const refreshTokenSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
    revokedAt: {
      type: Date,
    },
    replacedBy: {
      type: String,
    },
    ipAddress: {
      type: String,
    },
    userAgent: {
      type: String,
    },
  },
  {
    timestamps: true,
  },
);

// Index for automatic cleanup of expired tokens
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound index for better query performance
refreshTokenSchema.index({ user: 1, isRevoked: 1 });

// Instance method to check if token is expired
refreshTokenSchema.methods.isExpired = function () {
  return Date.now() >= this.expiresAt.getTime();
};

// Instance method to check if token is active
refreshTokenSchema.methods.isActive = function () {
  return !this.isRevoked && !this.isExpired();
};

// Instance method to revoke token
refreshTokenSchema.methods.revoke = async function (replacedByToken = null) {
  this.isRevoked = true;
  this.revokedAt = new Date();
  if (replacedByToken) {
    this.replacedBy = replacedByToken;
  }
  return this.save();
};

// Static method to find active token
refreshTokenSchema.statics.findActiveToken = async function (token) {
  return this.findOne({
    token,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  }).populate('user');
};

// Static method to revoke all user tokens
refreshTokenSchema.statics.revokeAllUserTokens = async function (userId) {
  return this.updateMany(
    {
      user: userId,
      isRevoked: false,
    },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
      },
    },
  );
};

// Static method to cleanup expired tokens (manual cleanup if needed)
refreshTokenSchema.statics.cleanupExpired = async function () {
  return this.deleteMany({
    expiresAt: { $lt: new Date() },
  });
};

const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);

module.exports = RefreshToken;
