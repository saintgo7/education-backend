/**
 * Category Controller
 * Handles category operations (CRUD, tree structure)
 */

const { Category, Post } = require('../models');
const ApiResponse = require('../utils/response');
const { paginate } = require('../utils/pagination');
const {
  NotFoundError,
  ConflictError,
  ValidationError,
} = require('../utils/errors');
const { invalidateCache } = require('../middlewares/cache');
const logger = require('../utils/logger');

/**
 * @desc    Get all categories
 * @route   GET /api/v1/categories
 * @access  Public
 */
const getCategories = async (req, res) => {
  const { parent, includeEmpty } = req.query;

  // Build query
  const query = {};

  if (parent !== undefined) {
    query.parent = parent === 'null' ? null : parent;
  }

  // Get categories
  let categories = await Category.find(query)
    .populate('parent', 'name slug')
    .populate('children', 'name slug description postCount')
    .sort({ order: 1, name: 1 });

  // Filter out empty categories if requested
  if (includeEmpty === 'false') {
    categories = categories.filter((cat) => cat.postCount > 0);
  }

  return ApiResponse.success(
    res,
    { categories },
    'Categories retrieved successfully'
  );
};

/**
 * @desc    Get category tree (hierarchical structure)
 * @route   GET /api/v1/categories/tree
 * @access  Public
 */
const getCategoryTree = async (req, res) => {
  const tree = await Category.getTree();

  return ApiResponse.success(
    res,
    { tree },
    'Category tree retrieved successfully'
  );
};

/**
 * @desc    Get single category
 * @route   GET /api/v1/categories/:id
 * @access  Public
 */
const getCategory = async (req, res) => {
  let category = await Category.findById(req.params.id)
    .populate('parent', 'name slug description')
    .populate('children', 'name slug description postCount')
    .catch(() => null);

  if (!category) {
    category = await Category.findOne({ slug: req.params.id })
      .populate('parent', 'name slug description')
      .populate('children', 'name slug description postCount');
  }

  if (!category) {
    throw new NotFoundError('Category not found');
  }

  return ApiResponse.success(
    res,
    { category },
    'Category retrieved successfully'
  );
};

/**
 * @desc    Create new category
 * @route   POST /api/v1/categories
 * @access  Private (Admin, Moderator)
 */
const createCategory = async (req, res) => {
  const { name, description, parent, order } = req.body;

  // Check if category with same name already exists
  const existingCategory = await Category.findOne({ name });
  if (existingCategory) {
    throw new ConflictError('Category with this name already exists');
  }

  // If parent specified, check if it exists
  if (parent) {
    const parentCategory = await Category.findById(parent);
    if (!parentCategory) {
      throw new NotFoundError('Parent category not found');
    }
  }

  // Create category
  const category = await Category.create({
    name,
    description,
    parent: parent || null,
    order: order || 0,
  });

  await category.populate('parent', 'name slug');

  // Invalidate caches
  await invalidateCache('categories:*');
  await invalidateCache('cache:/api/v1/categories*');

  logger.info(`Category created: ${category.name} by ${req.user.email}`);

  return ApiResponse.created(
    res,
    { category },
    'Category created successfully'
  );
};

/**
 * @desc    Update category
 * @route   PUT /api/v1/categories/:id
 * @access  Private (Admin, Moderator)
 */
const updateCategory = async (req, res) => {
  const { name, description, parent, order } = req.body;

  const category = await Category.findById(req.params.id);

  if (!category) {
    throw new NotFoundError('Category not found');
  }

  // Check if name is taken by another category
  if (name && name !== category.name) {
    const existingCategory = await Category.findOne({ name });
    if (existingCategory) {
      throw new ConflictError('Category with this name already exists');
    }
    category.name = name;
  }

  // Check if trying to set itself as parent
  if (parent && parent === category._id.toString()) {
    throw new ValidationError('Category cannot be its own parent');
  }

  // If parent specified, check if it exists
  if (parent !== undefined) {
    if (parent) {
      const parentCategory = await Category.findById(parent);
      if (!parentCategory) {
        throw new NotFoundError('Parent category not found');
      }

      // Check for circular reference
      const isCircular = await category.wouldCreateCircularReference(parent);
      if (isCircular) {
        throw new ValidationError('Cannot create circular category reference');
      }
    }
    category.parent = parent || null;
  }

  if (description !== undefined) category.description = description;
  if (order !== undefined) category.order = order;

  await category.save();
  await category.populate('parent', 'name slug');

  // Invalidate caches
  await invalidateCache('categories:*');
  await invalidateCache('cache:/api/v1/categories*');

  logger.info(`Category updated: ${category.name} by ${req.user.email}`);

  return ApiResponse.success(
    res,
    { category },
    'Category updated successfully'
  );
};

/**
 * @desc    Delete category
 * @route   DELETE /api/v1/categories/:id
 * @access  Private (Admin)
 */
const deleteCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw new NotFoundError('Category not found');
  }

  // Check if category has children
  const childrenCount = await Category.countDocuments({ parent: category._id });
  if (childrenCount > 0) {
    throw new ValidationError(
      'Cannot delete category with subcategories. Please delete or reassign subcategories first.'
    );
  }

  // Check if category has posts
  const postsCount = await Post.countDocuments({ categories: category._id });
  if (postsCount > 0) {
    throw new ValidationError(
      `Cannot delete category with ${postsCount} posts. Please reassign posts first.`
    );
  }

  await Category.findByIdAndDelete(category._id);

  // Invalidate caches
  await invalidateCache('categories:*');
  await invalidateCache('cache:/api/v1/categories*');

  logger.info(`Category deleted: ${category.name} by ${req.user.email}`);

  return ApiResponse.success(res, null, 'Category deleted successfully');
};

/**
 * @desc    Get category statistics
 * @route   GET /api/v1/categories/:id/stats
 * @access  Public
 */
const getCategoryStats = async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw new NotFoundError('Category not found');
  }

  // Get statistics
  const stats = {
    totalPosts: category.postCount,
    publishedPosts: await Post.countDocuments({
      categories: category._id,
      status: 'published',
    }),
    draftPosts: await Post.countDocuments({
      categories: category._id,
      status: 'draft',
    }),
    subcategories: await Category.countDocuments({ parent: category._id }),
  };

  // Get recent posts
  const recentPosts = await Post.find({
    categories: category._id,
    status: 'published',
  })
    .sort({ publishedAt: -1 })
    .limit(5)
    .select('title slug publishedAt viewCount likeCount')
    .populate('author', 'username firstName lastName');

  return ApiResponse.success(
    res,
    {
      category,
      stats,
      recentPosts,
    },
    'Category statistics retrieved successfully'
  );
};

/**
 * @desc    Reorder categories
 * @route   PUT /api/v1/categories/reorder
 * @access  Private (Admin, Moderator)
 */
const reorderCategories = async (req, res) => {
  const { categories } = req.body; // Array of { id, order }

  if (!Array.isArray(categories) || categories.length === 0) {
    throw new ValidationError('Categories array is required');
  }

  // Update order for each category
  const updatePromises = categories.map((item) =>
    Category.findByIdAndUpdate(item.id, { order: item.order })
  );

  await Promise.all(updatePromises);

  // Invalidate caches
  await invalidateCache('categories:*');
  await invalidateCache('cache:/api/v1/categories*');

  logger.info(`Categories reordered by ${req.user.email}`);

  return ApiResponse.success(res, null, 'Categories reordered successfully');
};

module.exports = {
  getCategories,
  getCategoryTree,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStats,
  reorderCategories,
};
