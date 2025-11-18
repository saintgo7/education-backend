const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment must be at least 1 character'],
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author is required'],
      index: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: [true, 'Post is required'],
      index: true,
    },
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
      index: true,
    },
    likeCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'hidden', 'deleted'],
        message: '{VALUE} is not a valid status',
      },
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Indexes for better query performance
commentSchema.index({ post: 1, parent: 1, createdAt: -1 });
commentSchema.index({ author: 1, createdAt: -1 });
commentSchema.index({ post: 1, status: 1 });

// Virtual for replies
commentSchema.virtual('replies', {
  ref: 'Comment',
  localField: '_id',
  foreignField: 'parent',
  options: { sort: { createdAt: 1 } },
});

// Virtual for likes
commentSchema.virtual('likes', {
  ref: 'Like',
  localField: '_id',
  foreignField: 'comment',
});

// Pre-save hook to update editedAt timestamp
commentSchema.pre('save', function (next) {
  if (this.isModified('content') && !this.isNew) {
    this.isEdited = true;
    this.editedAt = new Date();
  }
  next();
});

// Post-save hook to update post comment count
commentSchema.post('save', async function (doc) {
  if (doc.status === 'active' && !doc.parent) {
    const Post = mongoose.model('Post');
    await Post.findByIdAndUpdate(doc.post, {
      $inc: { commentCount: 1 },
    });
  }
});

// Post-remove hook to update post comment count
commentSchema.post('findOneAndDelete', async function (doc) {
  if (doc && doc.status === 'active' && !doc.parent) {
    const Post = mongoose.model('Post');
    await Post.findByIdAndUpdate(doc.post, {
      $inc: { commentCount: -1 },
    });
  }

  // Delete all child comments (replies)
  if (doc) {
    await this.model.deleteMany({ parent: doc._id });
  }
});

// Static method to find comments by post
commentSchema.statics.findByPost = function (postId, includeHidden = false) {
  const query = { post: postId, parent: null };
  if (!includeHidden) {
    query.status = 'active';
  }

  return this.find(query)
    .sort({ createdAt: -1 })
    .populate('author', 'username firstName lastName avatar')
    .populate({
      path: 'replies',
      match: { status: 'active' },
      populate: { path: 'author', select: 'username firstName lastName avatar' },
    });
};

// Static method to find comments by user
commentSchema.statics.findByUser = function (userId, options = {}) {
  return this.find({ author: userId, status: 'active' })
    .sort({ createdAt: -1 })
    .populate('post', 'title slug')
    .limit(options.limit || 20);
};

// Static method to get comment count for a post
commentSchema.statics.getPostCommentCount = async function (postId) {
  return this.countDocuments({ post: postId, status: 'active' });
};

// Instance method to update like count
commentSchema.methods.updateLikeCount = async function (increment = true) {
  this.likeCount += increment ? 1 : -1;
  this.likeCount = Math.max(0, this.likeCount);
  return this.save({ validateBeforeSave: false });
};

// Instance method to soft delete
commentSchema.methods.softDelete = async function () {
  this.status = 'deleted';
  return this.save();
};

const Comment = mongoose.model('Comment', commentSchema);

module.exports = Comment;
