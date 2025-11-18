const mongoose = require('mongoose');

const likeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      index: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      index: true,
    },
    comment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

// Compound indexes for uniqueness and performance
likeSchema.index({ user: 1, post: 1 }, { unique: true, sparse: true });
likeSchema.index({ user: 1, comment: 1 }, { unique: true, sparse: true });
likeSchema.index({ post: 1, createdAt: -1 });
likeSchema.index({ comment: 1, createdAt: -1 });

// Validation: Must have either post or comment, but not both
likeSchema.pre('validate', function (next) {
  if (!this.post && !this.comment) {
    next(new Error('Like must be associated with either a post or a comment'));
  } else if (this.post && this.comment) {
    next(new Error('Like cannot be associated with both post and comment'));
  } else {
    next();
  }
});

// Post-save hook to update like count
likeSchema.post('save', async function (doc) {
  if (doc.post) {
    const Post = mongoose.model('Post');
    await Post.findByIdAndUpdate(doc.post, { $inc: { likeCount: 1 } });
  } else if (doc.comment) {
    const Comment = mongoose.model('Comment');
    await Comment.findByIdAndUpdate(doc.comment, { $inc: { likeCount: 1 } });
  }
});

// Post-remove hook to update like count
likeSchema.post('findOneAndDelete', async function (doc) {
  if (doc && doc.post) {
    const Post = mongoose.model('Post');
    await Post.findByIdAndUpdate(doc.post, { $inc: { likeCount: -1 } });
  } else if (doc && doc.comment) {
    const Comment = mongoose.model('Comment');
    await Comment.findByIdAndUpdate(doc.comment, { $inc: { likeCount: -1 } });
  }
});

// Static method to check if user liked a post
likeSchema.statics.hasUserLikedPost = async function (userId, postId) {
  const like = await this.findOne({ user: userId, post: postId });
  return !!like;
};

// Static method to check if user liked a comment
likeSchema.statics.hasUserLikedComment = async function (userId, commentId) {
  const like = await this.findOne({ user: userId, comment: commentId });
  return !!like;
};

// Static method to get user's liked posts
likeSchema.statics.getUserLikedPosts = function (userId, options = {}) {
  return this.find({ user: userId, post: { $exists: true } })
    .sort({ createdAt: -1 })
    .populate('post')
    .limit(options.limit || 20);
};

const Like = mongoose.model('Like', likeSchema);

module.exports = Like;
