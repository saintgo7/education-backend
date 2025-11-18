/**
 * Tag Controller
 * Handles tag operations (CRUD, popular tags, search)
 */

const { Tag, Post } = require('../models');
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
 * @desc    Get all tags
 * @route   GET /api/v1/tags
 * @access  Public
 */
const getTags = async (req, res) => {
  const { search, sort, includeEmpty } = req.query;

  // Build query
  const query = {};

  if (search) {
    query.name = { $regex: search, $options: 'i' };
  }

  // Build sort
  let sortOption = { name: 1 };
  if (sort === 'popular') {
    sortOption = { postCount: -1 };
  } else if (sort === 'recent') {
    sortOption = { createdAt: -1 };
  }

  // Paginate
  const result = await paginate(Tag, query, {
    page: req.query.page,
    limit: req.query.limit || 50,
    sort: sortOption,
  });

  // Filter out empty tags if requested
  if (includeEmpty === 'false') {
    result.data = result.data.filter((tag) => tag.postCount > 0);
  }

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Tags retrieved successfully'
  );
};

/**
 * @desc    Get popular tags
 * @route   GET /api/v1/tags/popular
 * @access  Public
 */
const getPopularTags = async (req, res) => {
  const limit = parseInt(req.query.limit) || 20;

  const tags = await Tag.find({ postCount: { $gt: 0 } })
    .sort({ postCount: -1 })
    .limit(limit);

  return ApiResponse.success(
    res,
    { tags },
    'Popular tags retrieved successfully'
  );
};

/**
 * @desc    Get single tag
 * @route   GET /api/v1/tags/:id
 * @access  Public
 */
const getTag = async (req, res) => {
  let tag = await Tag.findById(req.params.id).catch(() => null);

  if (!tag) {
    tag = await Tag.findOne({ slug: req.params.id });
  }

  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  return ApiResponse.success(res, { tag }, 'Tag retrieved successfully');
};

/**
 * @desc    Create new tag
 * @route   POST /api/v1/tags
 * @access  Private (Admin, Moderator, Author)
 */
const createTag = async (req, res) => {
  const { name, description } = req.body;

  // Check if tag with same name already exists
  const existingTag = await Tag.findOne({ name: new RegExp(`^${name}$`, 'i') });
  if (existingTag) {
    throw new ConflictError('Tag with this name already exists');
  }

  // Create tag
  const tag = await Tag.create({
    name,
    description,
  });

  // Invalidate caches
  await invalidateCache('tags:*');
  await invalidateCache('cache:/api/v1/tags*');

  logger.info(`Tag created: ${tag.name} by ${req.user.email}`);

  return ApiResponse.created(res, { tag }, 'Tag created successfully');
};

/**
 * @desc    Update tag
 * @route   PUT /api/v1/tags/:id
 * @access  Private (Admin, Moderator)
 */
const updateTag = async (req, res) => {
  const { name, description } = req.body;

  const tag = await Tag.findById(req.params.id);

  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  // Check if name is taken by another tag
  if (name && name.toLowerCase() !== tag.name.toLowerCase()) {
    const existingTag = await Tag.findOne({ name: new RegExp(`^${name}$`, 'i') });
    if (existingTag) {
      throw new ConflictError('Tag with this name already exists');
    }
    tag.name = name;
  }

  if (description !== undefined) {
    tag.description = description;
  }

  await tag.save();

  // Invalidate caches
  await invalidateCache('tags:*');
  await invalidateCache('cache:/api/v1/tags*');

  logger.info(`Tag updated: ${tag.name} by ${req.user.email}`);

  return ApiResponse.success(res, { tag }, 'Tag updated successfully');
};

/**
 * @desc    Delete tag
 * @route   DELETE /api/v1/tags/:id
 * @access  Private (Admin)
 */
const deleteTag = async (req, res) => {
  const tag = await Tag.findById(req.params.id);

  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  // Check if tag has posts
  const postsCount = await Post.countDocuments({ tags: tag._id });
  if (postsCount > 0) {
    throw new ValidationError(
      `Cannot delete tag with ${postsCount} posts. Please remove tag from posts first.`
    );
  }

  await Tag.findByIdAndDelete(tag._id);

  // Invalidate caches
  await invalidateCache('tags:*');
  await invalidateCache('cache:/api/v1/tags*');

  logger.info(`Tag deleted: ${tag.name} by ${req.user.email}`);

  return ApiResponse.success(res, null, 'Tag deleted successfully');
};

/**
 * @desc    Search tags
 * @route   GET /api/v1/tags/search
 * @access  Public
 */
const searchTags = async (req, res) => {
  const { q } = req.query;

  if (!q || q.length < 2) {
    throw new ValidationError('Search term must be at least 2 characters');
  }

  const tags = await Tag.find({
    name: { $regex: q, $options: 'i' },
  })
    .sort({ postCount: -1 })
    .limit(20);

  return ApiResponse.success(
    res,
    { tags },
    'Search results retrieved successfully'
  );
};

/**
 * @desc    Get tag statistics
 * @route   GET /api/v1/tags/:id/stats
 * @access  Public
 */
const getTagStats = async (req, res) => {
  const tag = await Tag.findById(req.params.id);

  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  // Get statistics
  const stats = {
    totalPosts: tag.postCount,
    publishedPosts: await Post.countDocuments({
      tags: tag._id,
      status: 'published',
    }),
    draftPosts: await Post.countDocuments({
      tags: tag._id,
      status: 'draft',
    }),
  };

  // Get recent posts
  const recentPosts = await Post.find({
    tags: tag._id,
    status: 'published',
  })
    .sort({ publishedAt: -1 })
    .limit(5)
    .select('title slug publishedAt viewCount likeCount')
    .populate('author', 'username firstName lastName');

  // Get related tags (tags that appear together with this tag)
  const relatedTags = await Post.aggregate([
    { $match: { tags: tag._id, status: 'published' } },
    { $unwind: '$tags' },
    { $match: { tags: { $ne: tag._id } } },
    { $group: { _id: '$tags', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: 'tags',
        localField: '_id',
        foreignField: '_id',
        as: 'tag',
      },
    },
    { $unwind: '$tag' },
    {
      $project: {
        _id: '$tag._id',
        name: '$tag.name',
        slug: '$tag.slug',
        count: 1,
      },
    },
  ]);

  return ApiResponse.success(
    res,
    {
      tag,
      stats,
      recentPosts,
      relatedTags,
    },
    'Tag statistics retrieved successfully'
  );
};

/**
 * @desc    Merge tags (combine two tags into one)
 * @route   POST /api/v1/tags/:id/merge
 * @access  Private (Admin)
 */
const mergeTags = async (req, res) => {
  const { targetTagId } = req.body;

  const sourceTag = await Tag.findById(req.params.id);
  const targetTag = await Tag.findById(targetTagId);

  if (!sourceTag) {
    throw new NotFoundError('Source tag not found');
  }

  if (!targetTag) {
    throw new NotFoundError('Target tag not found');
  }

  if (sourceTag._id.toString() === targetTag._id.toString()) {
    throw new ValidationError('Cannot merge tag with itself');
  }

  // Find all posts with source tag and add target tag
  const posts = await Post.find({ tags: sourceTag._id });

  for (const post of posts) {
    // Remove source tag
    post.tags = post.tags.filter((t) => t.toString() !== sourceTag._id.toString());

    // Add target tag if not already present
    if (!post.tags.includes(targetTag._id)) {
      post.tags.push(targetTag._id);
    }

    await post.save({ validateBeforeSave: false });
  }

  // Delete source tag
  await Tag.findByIdAndDelete(sourceTag._id);

  // Recalculate post counts
  await Tag.recalculatePostCounts();

  // Invalidate caches
  await invalidateCache('tags:*');
  await invalidateCache('cache:/api/v1/tags*');
  await invalidateCache('posts:*');

  logger.info(`Tags merged: ${sourceTag.name} into ${targetTag.name} by ${req.user.email}`);

  return ApiResponse.success(
    res,
    { tag: targetTag },
    `Tag merged successfully. ${posts.length} posts updated.`
  );
};

module.exports = {
  getTags,
  getPopularTags,
  getTag,
  createTag,
  updateTag,
  deleteTag,
  searchTags,
  getTagStats,
  mergeTags,
};
