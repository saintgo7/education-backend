/**
 * Request Validation Middleware
 * Uses express-validator for input validation
 */

const { body, param, query, validationResult } = require('express-validator');
const { ValidationError } = require('../utils/errors');

/**
 * Validate request and throw error if validation fails
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((error) => ({
      field: error.path,
      message: error.msg,
      value: error.value,
    }));

    throw new ValidationError('Validation failed', formattedErrors);
  }

  next();
};

/**
 * User validation rules
 */
const userValidation = {
  register: [
    body('username')
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters')
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Username can only contain letters, numbers, and underscores'),
    body('email')
      .trim()
      .isEmail()
      .withMessage('Please provide a valid email address')
      .normalizeEmail(),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
    body('firstName')
      .optional()
      .trim()
      .isLength({ max: 50 })
      .withMessage('First name cannot exceed 50 characters'),
    body('lastName')
      .optional()
      .trim()
      .isLength({ max: 50 })
      .withMessage('Last name cannot exceed 50 characters'),
    validate,
  ],

  login: [
    body('identifier')
      .trim()
      .notEmpty()
      .withMessage('Email or username is required'),
    body('password')
      .notEmpty()
      .withMessage('Password is required'),
    validate,
  ],

  updateProfile: [
    body('username')
      .optional()
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters')
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Username can only contain letters, numbers, and underscores'),
    body('email')
      .optional()
      .trim()
      .isEmail()
      .withMessage('Please provide a valid email address')
      .normalizeEmail(),
    body('firstName')
      .optional()
      .trim()
      .isLength({ max: 50 })
      .withMessage('First name cannot exceed 50 characters'),
    body('lastName')
      .optional()
      .trim()
      .isLength({ max: 50 })
      .withMessage('Last name cannot exceed 50 characters'),
    body('bio')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Bio cannot exceed 500 characters'),
    body('socialLinks.twitter')
      .optional()
      .trim()
      .isURL()
      .withMessage('Invalid Twitter URL'),
    body('socialLinks.github')
      .optional()
      .trim()
      .isURL()
      .withMessage('Invalid GitHub URL'),
    body('socialLinks.linkedin')
      .optional()
      .trim()
      .isURL()
      .withMessage('Invalid LinkedIn URL'),
    body('socialLinks.website')
      .optional()
      .trim()
      .isURL()
      .withMessage('Invalid website URL'),
    validate,
  ],

  changePassword: [
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number'),
    body('confirmPassword')
      .custom((value, { req }) => value === req.body.newPassword)
      .withMessage('Passwords do not match'),
    validate,
  ],

  forgotPassword: [
    body('email')
      .trim()
      .isEmail()
      .withMessage('Please provide a valid email address')
      .normalizeEmail(),
    validate,
  ],

  resetPassword: [
    body('token')
      .notEmpty()
      .withMessage('Reset token is required'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
    body('confirmPassword')
      .custom((value, { req }) => value === req.body.password)
      .withMessage('Passwords do not match'),
    validate,
  ],
};

/**
 * Post validation rules
 */
const postValidation = {
  create: [
    body('title')
      .trim()
      .isLength({ min: 3, max: 200 })
      .withMessage('Title must be between 3 and 200 characters'),
    body('content')
      .trim()
      .isLength({ min: 10 })
      .withMessage('Content must be at least 10 characters'),
    body('excerpt')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Excerpt cannot exceed 500 characters'),
    body('categories')
      .optional()
      .isArray({ max: 5 })
      .withMessage('A post can have maximum 5 categories'),
    body('categories.*')
      .optional()
      .isMongoId()
      .withMessage('Invalid category ID'),
    body('tags')
      .optional()
      .isArray()
      .withMessage('Tags must be an array'),
    body('tags.*')
      .optional()
      .isMongoId()
      .withMessage('Invalid tag ID'),
    body('status')
      .optional()
      .isIn(['draft', 'published', 'archived'])
      .withMessage('Status must be draft, published, or archived'),
    body('allowComments')
      .optional()
      .isBoolean()
      .withMessage('Allow comments must be a boolean'),
    body('isFeatured')
      .optional()
      .isBoolean()
      .withMessage('Is featured must be a boolean'),
    validate,
  ],

  update: [
    body('title')
      .optional()
      .trim()
      .isLength({ min: 3, max: 200 })
      .withMessage('Title must be between 3 and 200 characters'),
    body('content')
      .optional()
      .trim()
      .isLength({ min: 10 })
      .withMessage('Content must be at least 10 characters'),
    body('excerpt')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Excerpt cannot exceed 500 characters'),
    body('categories')
      .optional()
      .isArray({ max: 5 })
      .withMessage('A post can have maximum 5 categories'),
    body('categories.*')
      .optional()
      .isMongoId()
      .withMessage('Invalid category ID'),
    body('tags')
      .optional()
      .isArray()
      .withMessage('Tags must be an array'),
    body('tags.*')
      .optional()
      .isMongoId()
      .withMessage('Invalid tag ID'),
    body('status')
      .optional()
      .isIn(['draft', 'published', 'archived'])
      .withMessage('Status must be draft, published, or archived'),
    body('allowComments')
      .optional()
      .isBoolean()
      .withMessage('Allow comments must be a boolean'),
    body('isFeatured')
      .optional()
      .isBoolean()
      .withMessage('Is featured must be a boolean'),
    validate,
  ],

  getAll: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),
    query('status')
      .optional()
      .isIn(['draft', 'published', 'archived'])
      .withMessage('Status must be draft, published, or archived'),
    query('category')
      .optional()
      .isMongoId()
      .withMessage('Invalid category ID'),
    query('tag')
      .optional()
      .isMongoId()
      .withMessage('Invalid tag ID'),
    query('author')
      .optional()
      .isMongoId()
      .withMessage('Invalid author ID'),
    query('search')
      .optional()
      .trim()
      .isLength({ min: 2 })
      .withMessage('Search term must be at least 2 characters'),
    query('sort')
      .optional()
      .isIn(['newest', 'oldest', 'popular', 'trending'])
      .withMessage('Invalid sort option'),
    validate,
  ],
};

/**
 * Comment validation rules
 */
const commentValidation = {
  create: [
    body('content')
      .trim()
      .isLength({ min: 1, max: 1000 })
      .withMessage('Comment must be between 1 and 1000 characters'),
    body('parentComment')
      .optional()
      .isMongoId()
      .withMessage('Invalid parent comment ID'),
    validate,
  ],

  update: [
    body('content')
      .trim()
      .isLength({ min: 1, max: 1000 })
      .withMessage('Comment must be between 1 and 1000 characters'),
    validate,
  ],
};

/**
 * Category validation rules
 */
const categoryValidation = {
  create: [
    body('name')
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Category name must be between 2 and 50 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Description cannot exceed 200 characters'),
    body('parent')
      .optional()
      .isMongoId()
      .withMessage('Invalid parent category ID'),
    validate,
  ],

  update: [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Category name must be between 2 and 50 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Description cannot exceed 200 characters'),
    body('parent')
      .optional()
      .isMongoId()
      .withMessage('Invalid parent category ID'),
    validate,
  ],
};

/**
 * Tag validation rules
 */
const tagValidation = {
  create: [
    body('name')
      .trim()
      .isLength({ min: 2, max: 30 })
      .withMessage('Tag name must be between 2 and 30 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Description cannot exceed 200 characters'),
    validate,
  ],

  update: [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 30 })
      .withMessage('Tag name must be between 2 and 30 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Description cannot exceed 200 characters'),
    validate,
  ],
};

/**
 * MongoDB ID validation
 */
const mongoIdValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ID format'),
  validate,
];

/**
 * Pagination validation
 */
const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  validate,
];

module.exports = {
  validate,
  userValidation,
  postValidation,
  commentValidation,
  categoryValidation,
  tagValidation,
  mongoIdValidation,
  paginationValidation,
};
