/**
 * Services Index
 * Central export for all service modules
 */

const authService = require('./authService');
const emailService = require('./emailService');
const uploadService = require('./uploadService');

module.exports = {
  authService,
  emailService,
  uploadService,
};
