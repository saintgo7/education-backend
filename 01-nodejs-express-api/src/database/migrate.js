/**
 * Database Migration Script
 * Sets up indexes and ensures database is properly configured
 */

const { connectDB, disconnectDB } = require('./connection');
const logger = require('../utils/logger');
const models = require('../models');

const { User, Post, Comment, Category, Tag, Like, RefreshToken } = models;

/**
 * Create indexes for better query performance
 */
const createIndexes = async () => {
  try {
    logger.info('Creating database indexes...');

    // User indexes
    await User.createIndexes();
    logger.info('✓ User indexes created');

    // Post indexes
    await Post.createIndexes();
    logger.info('✓ Post indexes created');

    // Comment indexes
    await Comment.createIndexes();
    logger.info('✓ Comment indexes created');

    // Category indexes
    await Category.createIndexes();
    logger.info('✓ Category indexes created');

    // Tag indexes
    await Tag.createIndexes();
    logger.info('✓ Tag indexes created');

    // Like indexes
    await Like.createIndexes();
    logger.info('✓ Like indexes created');

    // RefreshToken indexes
    await RefreshToken.createIndexes();
    logger.info('✓ RefreshToken indexes created');

    logger.info('All indexes created successfully');
  } catch (error) {
    logger.error(`Error creating indexes: ${error.message}`);
    throw error;
  }
};

/**
 * Create default categories
 */
const createDefaultCategories = async () => {
  try {
    logger.info('Creating default categories...');

    const defaultCategories = [
      { name: 'Technology', description: 'Articles about technology, programming, and software development', order: 1 },
      { name: 'Web Development', description: 'Frontend and backend web development tutorials', parent: null, order: 2 },
      { name: 'Mobile Development', description: 'iOS, Android, and cross-platform mobile development', order: 3 },
      { name: 'Data Science', description: 'Data analysis, machine learning, and AI', order: 4 },
      { name: 'DevOps', description: 'CI/CD, cloud infrastructure, and deployment', order: 5 },
      { name: 'Design', description: 'UI/UX design, graphics, and user experience', order: 6 },
      { name: 'Tutorials', description: 'Step-by-step guides and how-to articles', order: 7 },
      { name: 'News', description: 'Latest news and updates from the tech world', order: 8 },
    ];

    for (const categoryData of defaultCategories) {
      const existing = await Category.findOne({ name: categoryData.name });
      if (!existing) {
        await Category.create(categoryData);
        logger.info(`✓ Created category: ${categoryData.name}`);
      }
    }

    logger.info('Default categories created successfully');
  } catch (error) {
    logger.error(`Error creating default categories: ${error.message}`);
    throw error;
  }
};

/**
 * Create default tags
 */
const createDefaultTags = async () => {
  try {
    logger.info('Creating default tags...');

    const defaultTags = [
      'JavaScript',
      'TypeScript',
      'Node.js',
      'React',
      'Vue.js',
      'Angular',
      'Python',
      'Django',
      'Flask',
      'MongoDB',
      'PostgreSQL',
      'MySQL',
      'Docker',
      'Kubernetes',
      'AWS',
      'Azure',
      'Git',
      'GraphQL',
      'REST API',
      'Testing',
      'Security',
      'Performance',
      'Best Practices',
      'Tutorial',
      'Guide',
    ];

    for (const tagName of defaultTags) {
      const existing = await Tag.findOne({ name: tagName });
      if (!existing) {
        await Tag.create({ name: tagName });
        logger.info(`✓ Created tag: ${tagName}`);
      }
    }

    logger.info('Default tags created successfully');
  } catch (error) {
    logger.error(`Error creating default tags: ${error.message}`);
    throw error;
  }
};

/**
 * Create admin user
 */
const createAdminUser = async () => {
  try {
    logger.info('Checking for admin user...');

    const existingAdmin = await User.findOne({ role: 'admin' });

    if (!existingAdmin) {
      const admin = await User.create({
        username: 'admin',
        email: 'admin@blogapi.com',
        password: 'Admin@123456', // Change this in production!
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        isActive: true,
        isEmailVerified: true,
      });

      logger.info(`✓ Admin user created: ${admin.email}`);
      logger.warn('⚠️  Please change the default admin password immediately!');
    } else {
      logger.info('✓ Admin user already exists');
    }
  } catch (error) {
    logger.error(`Error creating admin user: ${error.message}`);
    throw error;
  }
};

/**
 * Run all migrations
 */
const runMigrations = async () => {
  try {
    logger.info('Starting database migration...\n');

    // Connect to database
    await connectDB();

    // Run migrations
    await createIndexes();
    await createDefaultCategories();
    await createDefaultTags();
    await createAdminUser();

    logger.info('\n✅ Database migration completed successfully!');
  } catch (error) {
    logger.error(`\n❌ Migration failed: ${error.message}`);
    process.exit(1);
  } finally {
    await disconnectDB();
  }
};

// Run migrations if executed directly
if (require.main === module) {
  runMigrations();
}

module.exports = { runMigrations, createIndexes, createDefaultCategories, createDefaultTags, createAdminUser };
