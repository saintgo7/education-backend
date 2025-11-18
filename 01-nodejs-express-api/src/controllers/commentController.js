/**
 * Comment Controller
 * Handles comment operations (CRUD, nested comments, like)
 */

const { Comment, Post, Like } = require('../models');
const ApiResponse = require('../utils/response');
const { paginate } = require('../utils/pagination');
const {
  NotFoundError,
  ValidationError,
  AuthorizationError,
} = require('../utils/errors');
const { invalidateCache } = require('../middlewares/cache');
const { emailService } = require('../services');
const logger = require('../utils/logger');

/**
 * @desc    Get comments for a post
 * @route   GET /api/v1/posts/:postId/comments
 * @access  Public
 */
const getPostComments = async (req, res) => {
  const { postId } = req.params;

  // Check if post exists
  const post = await Post.findById(postId);
  if (!post) {
    throw new NotFoundError('Post not found');
  }

  // Get root comments (no parent)
  const result = await paginate(
    Comment,
    {
      post: postId,
      parentComment: null,
    },
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: { createdAt: -1 },
      populate: [
        { path: 'author', select: 'username firstName lastName avatar' },
        {
          path: 'replies',
          populate: {
            path: 'author',
            select: 'username firstName lastName avatar',
          },
        },
      ],
    }
  );

  // Add isLiked flag if user is authenticated
  if (req.user) {
    for (const comment of result.data) {
      comment.isLiked = await comment.isLikedBy(req.user._id);

      // Check likes for replies
      if (comment.replies && comment.replies.length > 0) {
        for (const reply of comment.replies) {
          reply.isLiked = await reply.isLikedBy(req.user._id);
        }
      }
    }
  }

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Comments retrieved successfully'
  );
};

/**
 * @desc    Get single comment with replies
 * @route   GET /api/v1/comments/:id
 * @access  Public
 */
const getComment = async (req, res) => {
  const comment = await Comment.findById(req.params.id)
    .populate('author', 'username firstName lastName avatar')
    .populate({
      path: 'replies',
      populate: {
        path: 'author',
        select: 'username firstName lastName avatar',
      },
    })
    .populate('post', 'title slug');

  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  // Check if user liked the comment
  let isLiked = false;
  if (req.user) {
    isLiked = await comment.isLikedBy(req.user._id);
  }

  return ApiResponse.success(
    res,
    {
      comment: {
        ...comment.toJSON(),
        isLiked,
      },
    },
    'Comment retrieved successfully'
  );
};

/**
 * @desc    Create comment on a post
 * @route   POST /api/v1/posts/:postId/comments
 * @access  Private
 */
const createComment = async (req, res) => {
  const { postId } = req.params;
  const { content, parentComment } = req.body;

  // Check if post exists and allows comments
  const post = await Post.findById(postId).populate('author', 'email firstName username preferences');

  if (!post) {
    throw new NotFoundError('Post not found');
  }

  if (post.status !== 'published') {
    throw new ValidationError('Cannot comment on unpublished post');
  }

  if (!post.allowComments) {
    throw new ValidationError('Comments are disabled for this post');
  }

  // If replying to a comment, check if parent exists
  let parentCommentDoc = null;
  if (parentComment) {
    parentCommentDoc = await Comment.findById(parentComment);
    if (!parentCommentDoc) {
      throw new NotFoundError('Parent comment not found');
    }
    if (parentCommentDoc.post.toString() !== postId) {
      throw new ValidationError('Parent comment does not belong to this post');
    }
  }

  // Create comment
  const comment = await Comment.create({
    content,
    author: req.user._id,
    post: postId,
    parentComment: parentComment || null,
  });

  await comment.populate('author', 'username firstName lastName avatar');

  // Update post comment count
  await post.updateCommentCount(true);

  // Send notification email to post author (non-blocking)
  if (post.author._id.toString() !== req.user._id.toString() &&
      post.author.preferences?.emailNotifications) {
    emailService.sendNewCommentEmail(post.author, post, comment).catch((error) => {
      logger.error(`Failed to send comment notification email: ${error.message}`);
    });
  }

  // Invalidate caches
  await invalidateCache('comments:*');
  await invalidateCache('cache:/api/v1/posts/*/comments*');

  logger.info(`Comment created on post ${post.title} by ${req.user.email}`);

  return ApiResponse.created(res, { comment }, 'Comment created successfully');
};

/**
 * @desc    Update comment
 * @route   PUT /api/v1/comments/:id
 * @access  Private (Owner, Moderator, Admin)
 */
const updateComment = async (req, res) => {
  const { content } = req.body;

  const comment = await Comment.findById(req.params.id);

  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  comment.content = content;
  comment.isEdited = true;
  await comment.save();

  await comment.populate('author', 'username firstName lastName avatar');

  // Invalidate caches
  await invalidateCache('comments:*');
  await invalidateCache('cache:/api/v1/posts/*/comments*');

  logger.info(`Comment updated by ${req.user.email}`);

  return ApiResponse.success(res, { comment }, 'Comment updated successfully');
};

/**
 * @desc    Delete comment
 * @route   DELETE /api/v1/comments/:id
 * @access  Private (Owner, Moderator, Admin)
 */
const deleteComment = async (req, res) => {
  const comment = await Comment.findById(req.params.id);

  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  // Get post to update comment count
  const post = await Post.findById(comment.post);

  // Delete all replies
  const replies = await Comment.find({ parentComment: comment._id });
  await Comment.deleteMany({ parentComment: comment._id });

  // Delete all likes on this comment and its replies
  await Like.deleteMany({
    comment: { $in: [comment._id, ...replies.map((r) => r._id)] },
  });

  // Delete comment
  await Comment.findByIdAndDelete(comment._id);

  // Update post comment count
  if (post) {
    const totalDeleted = 1 + replies.length;
    post.commentCount = Math.max(0, post.commentCount - totalDeleted);
    await post.save({ validateBeforeSave: false });
  }

  // Invalidate caches
  await invalidateCache('comments:*');
  await invalidateCache('cache:/api/v1/posts/*/comments*');

  logger.info(`Comment deleted by ${req.user.email}`);

  return ApiResponse.success(res, null, 'Comment deleted successfully');
};

/**
 * @desc    Like/Unlike comment
 * @route   POST /api/v1/comments/:id/like
 * @access  Private
 */
const toggleLike = async (req, res) => {
  const comment = await Comment.findById(req.params.id);

  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  // Check if already liked
  const existingLike = await Like.findOne({
    user: req.user._id,
    comment: comment._id,
  });

  if (existingLike) {
    // Unlike
    await Like.findByIdAndDelete(existingLike._id);
    await comment.updateLikeCount(false);

    logger.info(`Comment unliked by ${req.user.email}`);

    return ApiResponse.success(
      res,
      { isLiked: false, likeCount: comment.likeCount },
      'Comment unliked successfully'
    );
  } else {
    // Like
    await Like.create({
      user: req.user._id,
      comment: comment._id,
      targetType: 'Comment',
    });
    await comment.updateLikeCount(true);

    logger.info(`Comment liked by ${req.user.email}`);

    return ApiResponse.success(
      res,
      { isLiked: true, likeCount: comment.likeCount },
      'Comment liked successfully'
    );
  }
};

/**
 * @desc    Get replies for a comment
 * @route   GET /api/v1/comments/:id/replies
 * @access  Public
 */
const getCommentReplies = async (req, res) => {
  const { id } = req.params;

  // Check if comment exists
  const comment = await Comment.findById(id);
  if (!comment) {
    throw new NotFoundError('Comment not found');
  }

  // Get replies
  const result = await paginate(
    Comment,
    {
      parentComment: id,
    },
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: { createdAt: 1 }, // Oldest first for replies
      populate: [
        { path: 'author', select: 'username firstName lastName avatar' },
      ],
    }
  );

  // Add isLiked flag if user is authenticated
  if (req.user) {
    for (const reply of result.data) {
      reply.isLiked = await reply.isLikedBy(req.user._id);
    }
  }

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'Replies retrieved successfully'
  );
};

/**
 * @desc    Get user's comments
 * @route   GET /api/v1/users/:userId/comments
 * @access  Public
 */
const getUserComments = async (req, res) => {
  const { userId } = req.params;

  const result = await paginate(
    Comment,
    {
      author: userId,
    },
    {
      page: req.query.page,
      limit: req.query.limit,
      sort: { createdAt: -1 },
      populate: [
        { path: 'post', select: 'title slug' },
        { path: 'author', select: 'username firstName lastName avatar' },
      ],
    }
  );

  return ApiResponse.paginated(
    res,
    result.data,
    result.pagination,
    'User comments retrieved successfully'
  );
};

module.exports = {
  getPostComments,
  getComment,
  createComment,
  updateComment,
  deleteComment,
  toggleLike,
  getCommentReplies,
  getUserComments,
};
