const mongoose = require('mongoose');
const slugify = require('slugify');

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
      index: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      index: true,
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: [500, 'Excerpt cannot exceed 500 characters'],
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
      minlength: [10, 'Content must be at least 10 characters'],
    },
    coverImage: {
      type: String,
      default: null,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author is required'],
      index: true,
    },
    categories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        index: true,
      },
    ],
    tags: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tag',
      },
    ],
    status: {
      type: String,
      enum: {
        values: ['draft', 'published', 'archived'],
        message: '{VALUE} is not a valid status',
      },
      default: 'draft',
      index: true,
    },
    publishedAt: {
      type: Date,
      index: true,
    },
    viewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    likeCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    commentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    readTime: {
      type: Number, // in minutes
      default: 0,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    allowComments: {
      type: Boolean,
      default: true,
    },
    seo: {
      metaTitle: String,
      metaDescription: String,
      metaKeywords: [String],
      ogImage: String,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Compound indexes for better query performance
postSchema.index({ author: 1, status: 1 });
postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ categories: 1, status: 1 });
postSchema.index({ tags: 1, status: 1 });
postSchema.index({ title: 'text', content: 'text', excerpt: 'text' });
postSchema.index({ isFeatured: 1, publishedAt: -1 });

// Virtual for comments
postSchema.virtual('comments', {
  ref: 'Comment',
  localField: '_id',
  foreignField: 'post',
  options: { sort: { createdAt: -1 } },
});

// Virtual for likes
postSchema.virtual('likes', {
  ref: 'Like',
  localField: '_id',
  foreignField: 'post',
});

// Pre-save hook to generate slug
postSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = slugify(this.title, {
      lower: true,
      strict: true,
      remove: /[*+~.()'"!:@]/g,
    });

    // Add timestamp to ensure uniqueness
    this.slug = `${this.slug}-${Date.now().toString(36)}`;
  }

  // Calculate read time (average reading speed: 200 words per minute)
  if (this.isModified('content')) {
    const wordCount = this.content.split(/\s+/).length;
    this.readTime = Math.ceil(wordCount / 200);
  }

  // Auto-generate excerpt if not provided
  if (this.isModified('content') && !this.excerpt) {
    const plainText = this.content.replace(/<[^>]*>/g, '');
    this.excerpt = plainText.substring(0, 200).trim() + '...';
  }

  // Set publishedAt when status changes to published
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }

  next();
});

// Pre-save hook to validate categories (max 5)
postSchema.pre('save', function (next) {
  if (this.categories && this.categories.length > 5) {
    next(new Error('A post cannot have more than 5 categories'));
  } else {
    next();
  }
});

// Static method to find published posts
postSchema.statics.findPublished = function (filter = {}) {
  return this.find({ status: 'published', ...filter }).sort({ publishedAt: -1 });
};

// Static method to find featured posts
postSchema.statics.findFeatured = function (limit = 5) {
  return this.find({ status: 'published', isFeatured: true })
    .sort({ publishedAt: -1 })
    .limit(limit)
    .populate('author', 'username firstName lastName avatar')
    .populate('categories', 'name slug');
};

// Static method to search posts
postSchema.statics.searchPosts = function (searchTerm, options = {}) {
  return this.find(
    {
      $text: { $search: searchTerm },
      status: 'published',
    },
    { score: { $meta: 'textScore' } },
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(options.limit || 20);
};

// Static method to get posts by category
postSchema.statics.findByCategory = function (categoryId, options = {}) {
  return this.find({
    categories: categoryId,
    status: 'published',
  })
    .sort({ publishedAt: -1 })
    .populate('author', 'username firstName lastName avatar')
    .populate('categories', 'name slug')
    .limit(options.limit || 20);
};

// Static method to get posts by tag
postSchema.statics.findByTag = function (tagId, options = {}) {
  return this.find({
    tags: tagId,
    status: 'published',
  })
    .sort({ publishedAt: -1 })
    .populate('author', 'username firstName lastName avatar')
    .populate('tags', 'name slug')
    .limit(options.limit || 20);
};

// Static method to get posts by author
postSchema.statics.findByAuthor = function (authorId, includeUnpublished = false) {
  const query = { author: authorId };
  if (!includeUnpublished) {
    query.status = 'published';
  }
  return this.find(query)
    .sort({ createdAt: -1 })
    .populate('categories', 'name slug')
    .populate('tags', 'name slug');
};

// Instance method to increment view count
postSchema.methods.incrementViewCount = async function () {
  this.viewCount += 1;
  return this.save({ validateBeforeSave: false });
};

// Instance method to update like count
postSchema.methods.updateLikeCount = async function (increment = true) {
  this.likeCount += increment ? 1 : -1;
  this.likeCount = Math.max(0, this.likeCount);
  return this.save({ validateBeforeSave: false });
};

// Instance method to update comment count
postSchema.methods.updateCommentCount = async function (increment = true) {
  this.commentCount += increment ? 1 : -1;
  this.commentCount = Math.max(0, this.commentCount);
  return this.save({ validateBeforeSave: false });
};

// Instance method to check if user liked the post
postSchema.methods.isLikedBy = async function (userId) {
  const Like = mongoose.model('Like');
  const like = await Like.findOne({ user: userId, post: this._id });
  return !!like;
};

const Post = mongoose.model('Post', postSchema);

module.exports = Post;
