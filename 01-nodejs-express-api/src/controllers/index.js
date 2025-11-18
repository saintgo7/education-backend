/**
 * Controllers Index
 * Central export for all controller modules
 */

const authController = require('./authController');
const userController = require('./userController');
const postController = require('./postController');
const commentController = require('./commentController');
const categoryController = require('./categoryController');
const tagController = require('./tagController');

module.exports = {
  authController,
  userController,
  postController,
  commentController,
  categoryController,
  tagController,
};
