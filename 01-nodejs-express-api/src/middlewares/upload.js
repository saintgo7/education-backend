/**
 * File Upload Middleware
 * Handles image uploads using Multer and Sharp for processing
 */

const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;
const config = require('../config');
const { AppError } = require('../utils/errors');

// Ensure upload directory exists
const ensureUploadDir = async () => {
  try {
    await fs.access(config.upload.uploadPath);
  } catch (error) {
    await fs.mkdir(config.upload.uploadPath, { recursive: true });
  }
};

// Initialize upload directory
ensureUploadDir();

/**
 * Configure multer storage (memory storage for processing with sharp)
 */
const storage = multer.memoryStorage();

/**
 * File filter to validate file types
 */
const fileFilter = (req, file, cb) => {
  // Check if file type is allowed
  if (config.upload.allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Invalid file type. Only ${config.upload.allowedMimeTypes.join(', ')} are allowed.`,
        400
      ),
      false
    );
  }
};

/**
 * Base multer configuration
 */
const upload = multer({
  storage,
  limits: {
    fileSize: config.upload.maxFileSize,
  },
  fileFilter,
});

/**
 * Process and save image with sharp
 * @param {Buffer} buffer - Image buffer
 * @param {string} filename - Filename
 * @param {Object} options - Processing options
 * @returns {Promise<string>} - Saved file path
 */
const processImage = async (buffer, filename, options = {}) => {
  const {
    width = 1200,
    height = null,
    quality = 90,
    format = 'jpeg',
    folder = 'images',
  } = options;

  // Create folder path
  const folderPath = path.join(config.upload.uploadPath, folder);
  await fs.mkdir(folderPath, { recursive: true });

  // Generate unique filename
  const ext = format === 'jpeg' ? 'jpg' : format;
  const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
  const filepath = path.join(folderPath, uniqueFilename);

  // Process image with sharp
  let sharpInstance = sharp(buffer);

  // Resize if dimensions provided
  if (width || height) {
    sharpInstance = sharpInstance.resize(width, height, {
      fit: 'inside',
      withoutEnlargement: true,
    });
  }

  // Convert to format and compress
  if (format === 'jpeg') {
    sharpInstance = sharpInstance.jpeg({ quality });
  } else if (format === 'png') {
    sharpInstance = sharpInstance.png({ quality });
  } else if (format === 'webp') {
    sharpInstance = sharpInstance.webp({ quality });
  }

  // Save file
  await sharpInstance.toFile(filepath);

  // Return relative path
  return path.join(folder, uniqueFilename);
};

/**
 * Middleware to process single image upload
 * @param {string} fieldName - Form field name
 * @param {Object} options - Processing options
 */
const uploadSingleImage = (fieldName, options = {}) => {
  return [
    upload.single(fieldName),
    async (req, res, next) => {
      try {
        if (!req.file) {
          return next();
        }

        // Process image
        const filepath = await processImage(req.file.buffer, req.file.originalname, options);

        // Attach file info to request
        req.uploadedFile = {
          filename: path.basename(filepath),
          path: filepath,
          url: `/${filepath.replace(/\\/g, '/')}`, // Convert Windows paths to URL format
          mimetype: req.file.mimetype,
          size: req.file.size,
        };

        next();
      } catch (error) {
        next(new AppError(`Failed to process image: ${error.message}`, 500));
      }
    },
  ];
};

/**
 * Middleware to process multiple image uploads
 * @param {string} fieldName - Form field name
 * @param {number} maxCount - Maximum number of files
 * @param {Object} options - Processing options
 */
const uploadMultipleImages = (fieldName, maxCount = 5, options = {}) => {
  return [
    upload.array(fieldName, maxCount),
    async (req, res, next) => {
      try {
        if (!req.files || req.files.length === 0) {
          return next();
        }

        // Process all images
        const processedFiles = await Promise.all(
          req.files.map(async (file) => {
            const filepath = await processImage(file.buffer, file.originalname, options);
            return {
              filename: path.basename(filepath),
              path: filepath,
              url: `/${filepath.replace(/\\/g, '/')}`,
              mimetype: file.mimetype,
              size: file.size,
            };
          })
        );

        // Attach files info to request
        req.uploadedFiles = processedFiles;

        next();
      } catch (error) {
        next(new AppError(`Failed to process images: ${error.message}`, 500));
      }
    },
  ];
};

/**
 * Middleware to upload avatar image
 */
const uploadAvatar = uploadSingleImage('avatar', {
  width: 400,
  height: 400,
  quality: 90,
  format: 'jpeg',
  folder: 'avatars',
});

/**
 * Middleware to upload post cover image
 */
const uploadPostCover = uploadSingleImage('coverImage', {
  width: 1200,
  height: 630,
  quality: 85,
  format: 'jpeg',
  folder: 'posts',
});

/**
 * Middleware to upload post images
 */
const uploadPostImages = uploadMultipleImages('images', 10, {
  width: 1200,
  quality: 85,
  format: 'jpeg',
  folder: 'posts',
});

/**
 * Delete file from filesystem
 * @param {string} filepath - Relative file path
 */
const deleteFile = async (filepath) => {
  try {
    const fullPath = path.join(config.upload.uploadPath, filepath);
    await fs.unlink(fullPath);
  } catch (error) {
    console.error(`Failed to delete file ${filepath}:`, error.message);
  }
};

/**
 * Delete multiple files from filesystem
 * @param {Array<string>} filepaths - Array of relative file paths
 */
const deleteFiles = async (filepaths) => {
  await Promise.all(filepaths.map((filepath) => deleteFile(filepath)));
};

module.exports = {
  upload,
  uploadSingleImage,
  uploadMultipleImages,
  uploadAvatar,
  uploadPostCover,
  uploadPostImages,
  processImage,
  deleteFile,
  deleteFiles,
};
