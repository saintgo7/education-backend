const mongoose = require('mongoose');
const slugify = require('slugify');

const tagSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Tag name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Tag name must be at least 2 characters'],
      maxlength: [30, 'Tag name cannot exceed 30 characters'],
      index: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      index: true,
    },
    description: {
      type: String,
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },
    color: {
      type: String,
      match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color'],
      default: '#10B981',
    },
    postCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Indexes
tagSchema.index({ slug: 1 });
tagSchema.index({ postCount: -1 });

// Virtual for posts
tagSchema.virtual('posts', {
  ref: 'Post',
  localField: '_id',
  foreignField: 'tags',
});

// Pre-save hook to generate slug
tagSchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = slugify(this.name, {
      lower: true,
      strict: true,
      remove: /[*+~.()'"!:@]/g,
    });
  }
  next();
});

// Static method to find active tags
tagSchema.statics.findActive = function () {
  return this.find({ isActive: true }).sort({ name: 1 });
};

// Static method to find popular tags
tagSchema.statics.findPopular = function (limit = 20) {
  return this.find({ isActive: true, postCount: { $gt: 0 } })
    .sort({ postCount: -1 })
    .limit(limit);
};

// Static method to search tags
tagSchema.statics.searchTags = function (searchTerm, limit = 10) {
  return this.find({
    name: { $regex: searchTerm, $options: 'i' },
    isActive: true,
  })
    .sort({ postCount: -1 })
    .limit(limit);
};

// Instance method to update post count
tagSchema.methods.updatePostCount = async function () {
  const Post = mongoose.model('Post');
  const count = await Post.countDocuments({
    tags: this._id,
    status: 'published',
  });
  this.postCount = count;
  return this.save({ validateBeforeSave: false });
};

const Tag = mongoose.model('Tag', tagSchema);

module.exports = Tag;
