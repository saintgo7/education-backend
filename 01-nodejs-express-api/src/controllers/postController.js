/**
 * Post Controller
 * Handles blog post operations (CRUD, search, filter, like)
 */

const { Post, Like, Comment, Category, Tag } = require('../models');
const ApiResponse = require('../utils/response');
const { paginate } = require('../utils/pagination');
const {
  NotFoundError,
  AuthorizationError,
  ValidationError,
} = require('../utils/errors');
const { deleteFile } = require('../middlewares/upload');
const { invalidateCache } = require('../middlewares/cache');
const logger = require('../utils/logger');

/**
 * @desc    Get all posts (with filters and pagination)
 * @route   GET /api/v1/posts
 * @access  Public
 */
const getPosts = async (req, res) => {
  const { status, category, tag, author, search, sort, featured } = req.query;

  // Build query
  const query = {};

  // Only show published posts for non-authenticated users
  if (!req.user || !['admin', 'moderator'].includes(req.user.role)) {
    query.status = 'published';
  } else if (status) {
    query.status = status;
  }

  if (category) {
    query.categories = category;
  }

  if (tag) {
    query.tags = tag;
  }

  if (author) {
    query.author = author;
  }

  if (featured === 'true') {
    query.isFeatured = true;
  }

  if (search) {
    query.$text = { $search: search };
  }

  // Build sort
  let sortOption = { publishedAt: -1, createdAt: -1 };
  if (sort === 'oldest') {
    sortOption = { publishedAt: 1, createdAt: 1 };
  } else if (sort === 'popular') {
    sortOption = { viewCount: -1 };
  } else if (sort === 'trending') {
    sortOption = { likeCount: -1, viewCount: -1 };
  }

  // Add text score for search
  const projection = search ? { score: { $meta: 'textScore' } } : {};
  if (search) {
    sortOption = { score: { $meta: 'textScore' } };
  }

  // Paginate
  const result = await paginate(Post, query, {
    page: req.query.page,
    limit: req.query.limit,
    sort: sortOption,
    select: projection,
    populate: [
      { path: 'author', select: 'username firstName lastName avatar' },
      { path: 'categories', select: 'name slug' },
      { path: 'tags', select: 'name slug' },
    ],
  });

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Posts retrieved successfully'
  );
};

/**
 * @desc    Get single post by ID or slug
 * @route   GET /api/v1/posts/:id
 * @access  Public
 */
const getPost = async (req, res) => {
  const { id } = req.params;

  // Try to find by ID or slug
  let post = await Post.findById(id)
    .populate('author', 'username firstName lastName avatar bio')
    .populate('categories', 'name slug description')
    .populate('tags', 'name slug')
    .catch(() => null);

  if (!post) {
    post = await Post.findOne({ slug: id })
      .populate('author', 'username firstName lastName avatar bio')
      .populate('categories', 'name slug description')
      .populate('tags', 'name slug');
  }

  if (!post) {
    throw new NotFoundError('Post not found');
  }

  // Check if user can view unpublished post
  if (post.status !== 'published') {
    if (!req.user || (req.user._id.toString() !== post.author._id.toString() &&
        !['admin', 'moderator'].includes(req.user.role))) {
      throw new AuthorizationError('You do not have permission to view this post');
    }
  }

  // Increment view count (non-blocking)
  post.incrementViewCount().catch((error) => {
    logger.error(`Failed to increment view count: ${error.message}`);
  });

  // Check if current user liked the post
  let isLiked = false;
  if (req.user) {
    isLiked = await post.isLikedBy(req.user._id);
  }

  return ApiResponse.success(
    res,
    {
      post: {
        ...post.toJSON(),
        isLiked,
      },
    },
    'Post retrieved successfully'
  );
};

/**
 * @desc    Create new post
 * @route   POST /api/v1/posts
 * @access  Private (Author, Moderator, Admin)
 */
const createPost = async (req, res) => {
  const {
    title,
    content,
    excerpt,
    categories,
    tags,
    status,
    allowComments,
    isFeatured,
    seo,
  } = req.body;

  // Validate categories exist
  if (categories && categories.length > 0) {
    const categoriesCount = await Category.countDocuments({
      _id: { $in: categories },
    });
    if (categoriesCount !== categories.length) {
      throw new ValidationError('One or more categories do not exist');
    }
  }

  // Validate tags exist
  if (tags && tags.length > 0) {
    const tagsCount = await Tag.countDocuments({ _id: { $in: tags } });
    if (tagsCount !== tags.length) {
      throw new ValidationError('One or more tags do not exist');
    }
  }

  // Create post
  const post = await Post.create({
    title,
    content,
    excerpt,
    author: req.user._id,
    categories,
    tags,
    status: status || 'draft',
    allowComments: allowComments !== undefined ? allowComments : true,
    isFeatured: ['admin', 'moderator'].includes(req.user.role) ? isFeatured : false,
    coverImage: req.uploadedFile?.path,
    seo,
  });

  await post.populate([
    { path: 'author', select: 'username firstName lastName avatar' },
    { path: 'categories', select: 'name slug' },
    { path: 'tags', select: 'name slug' },
  ]);

  // Invalidate posts cache
  await invalidateCache('posts:*');
  await invalidateCache('cache:/api/v1/posts*');

  logger.info(`Post created: ${post.title} by ${req.user.email}`);

  return ApiResponse.created(res, { post }, 'Post created successfully');
};

/**
 * @desc    Update post
 * @route   PUT /api/v1/posts/:id
 * @access  Private (Owner, Moderator, Admin)
 */
const updatePost = async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    throw new NotFoundError('Post not found');
  }

  const {
    title,
    content,
    excerpt,
    categories,
    tags,
    status,
    allowComments,
    isFeatured,
    isPinned,
    seo,
  } = req.body;

  // Validate categories exist
  if (categories && categories.length > 0) {
    const categoriesCount = await Category.countDocuments({
      _id: { $in: categories },
    });
    if (categoriesCount !== categories.length) {
      throw new ValidationError('One or more categories do not exist');
    }
  }

  // Validate tags exist
  if (tags && tags.length > 0) {
    const tagsCount = await Tag.countDocuments({ _id: { $in: tags } });
    if (tagsCount !== tags.length) {
      throw new ValidationError('One or more tags do not exist');
    }
  }

  // Update fields
  if (title) post.title = title;
  if (content) post.content = content;
  if (excerpt !== undefined) post.excerpt = excerpt;
  if (categories) post.categories = categories;
  if (tags) post.tags = tags;
  if (status) post.status = status;
  if (allowComments !== undefined) post.allowComments = allowComments;
  if (seo) post.seo = { ...post.seo, ...seo };

  // Only admin/moderator can set featured/pinned
  if (['admin', 'moderator'].includes(req.user.role)) {
    if (isFeatured !== undefined) post.isFeatured = isFeatured;
    if (isPinned !== undefined) post.isPinned = isPinned;
  }

  // Update cover image if uploaded
  if (req.uploadedFile) {
    // Delete old cover image
    if (post.coverImage) {
      await deleteFile(post.coverImage);
    }
    post.coverImage = req.uploadedFile.path;
  }

  await post.save();
  await post.populate([
    { path: 'author', select: 'username firstName lastName avatar' },
    { path: 'categories', select: 'name slug' },
    { path: 'tags', select: 'name slug' },
  ]);

  // Invalidate caches
  await invalidateCache('posts:*');
  await invalidateCache('cache:/api/v1/posts*');

  logger.info(`Post updated: ${post.title} by ${req.user.email}`);

  return ApiResponse.success(res, { post }, 'Post updated successfully');
};

/**
 * @desc    Delete post
 * @route   DELETE /api/v1/posts/:id
 * @access  Private (Owner, Moderator, Admin)
 */
const deletePost = async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    throw new NotFoundError('Post not found');
  }

  // Delete cover image
  if (post.coverImage) {
    await deleteFile(post.coverImage);
  }

  // Delete all comments on this post
  await Comment.deleteMany({ post: post._id });

  // Delete all likes on this post
  await Like.deleteMany({ post: post._id });

  // Delete post
  await Post.findByIdAndDelete(post._id);

  // Invalidate caches
  await invalidateCache('posts:*');
  await invalidateCache('cache:/api/v1/posts*');
  await invalidateCache('comments:*');

  logger.info(`Post deleted: ${post.title} by ${req.user.email}`);

  return ApiResponse.success(res, null, 'Post deleted successfully');
};

/**
 * @desc    Publish post (change status to published)
 * @route   PUT /api/v1/posts/:id/publish
 * @access  Private (Owner, Moderator, Admin)
 */
const publishPost = async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    throw new NotFoundError('Post not found');
  }

  if (post.status === 'published') {
    throw new ValidationError('Post is already published');
  }

  post.status = 'published';
  if (!post.publishedAt) {
    post.publishedAt = new Date();
  }

  await post.save();

  // Invalidate caches
  await invalidateCache('posts:*');
  await invalidateCache('cache:/api/v1/posts*');

  logger.info(`Post published: ${post.title} by ${req.user.email}`);

  return ApiResponse.success(res, { post }, 'Post published successfully');
};

/**
 * @desc    Like/Unlike post
 * @route   POST /api/v1/posts/:id/like
 * @access  Private
 */
const toggleLike = async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    throw new NotFoundError('Post not found');
  }

  if (post.status !== 'published') {
    throw new ValidationError('Cannot like unpublished post');
  }

  // Check if already liked
  const existingLike = await Like.findOne({
    user: req.user._id,
    post: post._id,
  });

  if (existingLike) {
    // Unlike
    await Like.findByIdAndDelete(existingLike._id);
    await post.updateLikeCount(false);

    logger.info(`Post unliked: ${post.title} by ${req.user.email}`);

    return ApiResponse.success(
      res,
      { isLiked: false, likeCount: post.likeCount },
      'Post unliked successfully'
    );
  } else {
    // Like
    await Like.create({
      user: req.user._id,
      post: post._id,
      targetType: 'Post',
    });
    await post.updateLikeCount(true);

    logger.info(`Post liked: ${post.title} by ${req.user.email}`);

    return ApiResponse.success(
      res,
      { isLiked: true, likeCount: post.likeCount },
      'Post liked successfully'
    );
  }
};

/**
 * @desc    Get featured posts
 * @route   GET /api/v1/posts/featured
 * @access  Public
 */
const getFeaturedPosts = async (req, res) => {
  const limit = parseInt(req.query.limit) || 5;

  const posts = await Post.findFeatured(limit);

  return ApiResponse.success(
    res,
    { posts },
    'Featured posts retrieved successfully'
  );
};

/**
 * @desc    Get trending posts (most liked in last 7 days)
 * @route   GET /api/v1/posts/trending
 * @access  Public
 */
const getTrendingPosts = async (req, res) => {
  const limit = parseInt(req.query.limit) || 10;
  const daysAgo = new Date();
  daysAgo.setDate(daysAgo.getDate() - 7);

  const posts = await Post.find({
    status: 'published',
    publishedAt: { $gte: daysAgo },
  })
    .sort({ likeCount: -1, viewCount: -1 })
    .limit(limit)
    .populate('author', 'username firstName lastName avatar')
    .populate('categories', 'name slug')
    .populate('tags', 'name slug');

  return ApiResponse.success(
    res,
    { posts },
    'Trending posts retrieved successfully'
  );
};

/**
 * @desc    Get posts by category
 * @route   GET /api/v1/posts/category/:categoryId
 * @access  Public
 */
const getPostsByCategory = async (req, res) => {
  const { categoryId } = req.params;

  // Check if category exists
  const category = await Category.findById(categoryId);
  if (!category) {
    throw new NotFoundError('Category not found');
  }

  // Paginate
  const result = await paginate(
    Post,
    {
      categories: categoryId,
      status: 'published',
    },
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: { publishedAt: -1 },
      populate: [
        { path: 'author', select: 'username firstName lastName avatar' },
        { path: 'categories', select: 'name slug' },
        { path: 'tags', select: 'name slug' },
      ],
    }
  );

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Posts retrieved successfully'
  );
};

/**
 * @desc    Get posts by tag
 * @route   GET /api/v1/posts/tag/:tagId
 * @access  Public
 */
const getPostsByTag = async (req, res) => {
  const { tagId } = req.params;

  // Check if tag exists
  const tag = await Tag.findById(tagId);
  if (!tag) {
    throw new NotFoundError('Tag not found');
  }

  // Paginate
  const result = await paginate(
    Post,
    {
      tags: tagId,
      status: 'published',
    },
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: { publishedAt: -1 },
      populate: [
        { path: 'author', select: 'username firstName lastName avatar' },
        { path: 'categories', select: 'name slug' },
        { path: 'tags', select: 'name slug' },
      ],
    }
  );

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Posts retrieved successfully'
  );
};

module.exports = {
  getPosts,
  getPost,
  createPost,
  updatePost,
  deletePost,
  publishPost,
  toggleLike,
  getFeaturedPosts,
  getTrendingPosts,
  getPostsByCategory,
  getPostsByTag,
};
