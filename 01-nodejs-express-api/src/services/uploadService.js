/**
 * Upload Service
 * Handles file upload operations and cloud storage integration
 */

const path = require('path');
const fs = require('fs').promises;
const config = require('../config');
const logger = require('../utils/logger');
const { AppError } = require('../utils/errors');

/**
 * Validate file type
 * @param {string} mimetype - File MIME type
 * @param {Array<string>} allowedTypes - Array of allowed MIME types
 * @returns {boolean} True if file type is valid
 */
const validateFileType = (mimetype, allowedTypes = config.upload.allowedMimeTypes) => {
  return allowedTypes.includes(mimetype);
};

/**
 * Validate file size
 * @param {number} size - File size in bytes
 * @param {number} maxSize - Maximum file size in bytes
 * @returns {boolean} True if file size is valid
 */
const validateFileSize = (size, maxSize = config.upload.maxFileSize) => {
  return size <= maxSize;
};

/**
 * Generate unique filename
 * @param {string} originalName - Original filename
 * @returns {string} Unique filename
 */
const generateUniqueFilename = (originalName) => {
  const timestamp = Date.now();
  const random = Math.round(Math.random() * 1e9);
  const ext = path.extname(originalName);
  const name = path.basename(originalName, ext)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .substring(0, 50);

  return `${name}-${timestamp}-${random}${ext}`;
};

/**
 * Get file extension from filename
 * @param {string} filename - Filename
 * @returns {string} File extension
 */
const getFileExtension = (filename) => {
  return path.extname(filename).toLowerCase();
};

/**
 * Check if file exists
 * @param {string} filepath - File path
 * @returns {Promise<boolean>} True if file exists
 */
const fileExists = async (filepath) => {
  try {
    await fs.access(filepath);
    return true;
  } catch (error) {
    return false;
  }
};

/**
 * Delete file from filesystem
 * @param {string} filepath - Relative file path
 * @returns {Promise<boolean>} True if file was deleted
 */
const deleteFile = async (filepath) => {
  try {
    const fullPath = path.join(config.upload.uploadPath, filepath);
    const exists = await fileExists(fullPath);

    if (exists) {
      await fs.unlink(fullPath);
      logger.info(`Deleted file: ${filepath}`);
      return true;
    }

    return false;
  } catch (error) {
    logger.error(`Failed to delete file ${filepath}: ${error.message}`);
    return false;
  }
};

/**
 * Delete multiple files
 * @param {Array<string>} filepaths - Array of relative file paths
 * @returns {Promise<Object>} Object containing success and failure counts
 */
const deleteFiles = async (filepaths) => {
  const results = await Promise.allSettled(
    filepaths.map((filepath) => deleteFile(filepath))
  );

  const succeeded = results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
  const failed = results.length - succeeded;

  return { succeeded, failed, total: results.length };
};

/**
 * Get file size
 * @param {string} filepath - Relative file path
 * @returns {Promise<number>} File size in bytes
 */
const getFileSize = async (filepath) => {
  try {
    const fullPath = path.join(config.upload.uploadPath, filepath);
    const stats = await fs.stat(fullPath);
    return stats.size;
  } catch (error) {
    logger.error(`Failed to get file size: ${error.message}`);
    throw new AppError('Failed to get file size', 500);
  }
};

/**
 * Create directory if it doesn't exist
 * @param {string} dirPath - Directory path
 * @returns {Promise<void>}
 */
const ensureDirectory = async (dirPath) => {
  try {
    await fs.access(dirPath);
  } catch (error) {
    await fs.mkdir(dirPath, { recursive: true });
    logger.info(`Created directory: ${dirPath}`);
  }
};

/**
 * Clean up old files (older than specified days)
 * @param {string} directory - Directory to clean
 * @param {number} daysOld - Files older than this will be deleted
 * @returns {Promise<number>} Number of files deleted
 */
const cleanupOldFiles = async (directory, daysOld = 30) => {
  try {
    const fullPath = path.join(config.upload.uploadPath, directory);
    const files = await fs.readdir(fullPath);
    const now = Date.now();
    const maxAge = daysOld * 24 * 60 * 60 * 1000;

    let deletedCount = 0;

    for (const file of files) {
      const filePath = path.join(fullPath, file);
      const stats = await fs.stat(filePath);

      if (now - stats.mtimeMs > maxAge) {
        await fs.unlink(filePath);
        deletedCount++;
      }
    }

    logger.info(`Cleaned up ${deletedCount} old files from ${directory}`);
    return deletedCount;
  } catch (error) {
    logger.error(`Failed to cleanup old files: ${error.message}`);
    return 0;
  }
};

/**
 * Get total storage usage
 * @param {string} directory - Directory to calculate
 * @returns {Promise<number>} Total size in bytes
 */
const getStorageUsage = async (directory = '') => {
  try {
    const fullPath = path.join(config.upload.uploadPath, directory);
    const files = await fs.readdir(fullPath, { withFileTypes: true });

    let totalSize = 0;

    for (const file of files) {
      const filePath = path.join(fullPath, file.name);

      if (file.isDirectory()) {
        totalSize += await getStorageUsage(path.join(directory, file.name));
      } else {
        const stats = await fs.stat(filePath);
        totalSize += stats.size;
      }
    }

    return totalSize;
  } catch (error) {
    logger.error(`Failed to get storage usage: ${error.message}`);
    return 0;
  }
};

/**
 * Format file size to human readable format
 * @param {number} bytes - Size in bytes
 * @returns {string} Formatted size string
 */
const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
};

/**
 * Upload file to cloud storage (placeholder for AWS S3, CloudFlare, etc.)
 * @param {Buffer} buffer - File buffer
 * @param {string} filename - Filename
 * @param {string} mimetype - File MIME type
 * @returns {Promise<Object>} Upload result with URL
 */
const uploadToCloud = async (buffer, filename, mimetype) => {
  // Placeholder for cloud storage implementation
  // In production, implement AWS S3, CloudFlare R2, or other cloud storage

  /*
  Example with AWS S3:

  const AWS = require('aws-sdk');
  const s3 = new AWS.S3({
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
    region: config.aws.region,
  });

  const params = {
    Bucket: config.aws.s3Bucket,
    Key: filename,
    Body: buffer,
    ContentType: mimetype,
    ACL: 'public-read',
  };

  const result = await s3.upload(params).promise();
  return {
    url: result.Location,
    key: result.Key,
    bucket: result.Bucket,
  };
  */

  logger.warn('Cloud upload not implemented. Using local storage.');
  throw new AppError('Cloud upload not implemented', 501);
};

module.exports = {
  validateFileType,
  validateFileSize,
  generateUniqueFilename,
  getFileExtension,
  fileExists,
  deleteFile,
  deleteFiles,
  getFileSize,
  ensureDirectory,
  cleanupOldFiles,
  getStorageUsage,
  formatFileSize,
  uploadToCloud,
};
