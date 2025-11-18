const mongoose = require('mongoose');
const slugify = require('slugify');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [50, 'Category name cannot exceed 50 characters'],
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
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    color: {
      type: String,
      match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Please provide a valid hex color'],
      default: '#3B82F6',
    },
    icon: {
      type: String,
    },
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    postCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Indexes
categorySchema.index({ slug: 1 });
categorySchema.index({ parent: 1, order: 1 });

// Virtual for posts
categorySchema.virtual('posts', {
  ref: 'Post',
  localField: '_id',
  foreignField: 'categories',
});

// Virtual for children categories
categorySchema.virtual('children', {
  ref: 'Category',
  localField: '_id',
  foreignField: 'parent',
  options: { sort: { order: 1, name: 1 } },
});

// Pre-save hook to generate slug
categorySchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = slugify(this.name, {
      lower: true,
      strict: true,
      remove: /[*+~.()'"!:@]/g,
    });
  }
  next();
});

// Static method to find active categories
categorySchema.statics.findActive = function () {
  return this.find({ isActive: true }).sort({ order: 1, name: 1 });
};

// Static method to find top-level categories
categorySchema.statics.findTopLevel = function () {
  return this.find({ parent: null, isActive: true })
    .sort({ order: 1, name: 1 })
    .populate('children');
};

// Static method to get category tree
categorySchema.statics.getCategoryTree = async function () {
  const categories = await this.find({ isActive: true }).sort({ order: 1, name: 1 }).lean();

  const categoryMap = {};
  const rootCategories = [];

  // Create a map of all categories
  categories.forEach((category) => {
    categoryMap[category._id] = { ...category, children: [] };
  });

  // Build the tree structure
  categories.forEach((category) => {
    if (category.parent) {
      const parentCategory = categoryMap[category.parent];
      if (parentCategory) {
        parentCategory.children.push(categoryMap[category._id]);
      }
    } else {
      rootCategories.push(categoryMap[category._id]);
    }
  });

  return rootCategories;
};

// Instance method to update post count
categorySchema.methods.updatePostCount = async function () {
  const Post = mongoose.model('Post');
  const count = await Post.countDocuments({
    categories: this._id,
    status: 'published',
  });
  this.postCount = count;
  return this.save({ validateBeforeSave: false });
};

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
