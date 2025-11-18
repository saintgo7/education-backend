/**
 * Email Service
 * Handles email sending functionality
 * Note: This is a placeholder implementation. In production, use a service like SendGrid, AWS SES, or Nodemailer
 */

const config = require('../config');
const logger = require('../utils/logger');

/**
 * Send email (placeholder implementation)
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.text - Plain text content
 * @param {string} options.html - HTML content
 * @returns {Promise<boolean>} True if email was sent successfully
 */
const sendEmail = async ({ to, subject, text, html }) => {
  try {
    // In production, implement actual email sending here
    // Example with nodemailer:
    /*
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: config.email.smtp.host,
      port: config.email.smtp.port,
      auth: {
        user: config.email.smtp.user,
        pass: config.email.smtp.password,
      },
    });

    await transporter.sendMail({
      from: config.email.from,
      to,
      subject,
      text,
      html,
    });
    */

    // Placeholder: Just log the email
    logger.info(`[Email Placeholder] Sending email to ${to}`);
    logger.debug(`Subject: ${subject}`);
    logger.debug(`Text: ${text}`);

    return true;
  } catch (error) {
    logger.error(`Failed to send email: ${error.message}`);
    throw error;
  }
};

/**
 * Send welcome email to new user
 * @param {Object} user - User object
 * @returns {Promise<boolean>}
 */
const sendWelcomeEmail = async (user) => {
  const subject = 'Welcome to Blog API!';
  const text = `
    Hi ${user.firstName || user.username},

    Welcome to Blog API! We're excited to have you on board.

    You can now start creating and sharing your blog posts with our community.

    If you have any questions, feel free to reach out to our support team.

    Best regards,
    Blog API Team
  `;

  const html = `
    <h1>Welcome to Blog API!</h1>
    <p>Hi ${user.firstName || user.username},</p>
    <p>Welcome to Blog API! We're excited to have you on board.</p>
    <p>You can now start creating and sharing your blog posts with our community.</p>
    <p>If you have any questions, feel free to reach out to our support team.</p>
    <br>
    <p>Best regards,<br>Blog API Team</p>
  `;

  return sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });
};

/**
 * Send email verification email
 * @param {Object} user - User object
 * @param {string} token - Verification token
 * @returns {Promise<boolean>}
 */
const sendVerificationEmail = async (user, token) => {
  const verificationUrl = `${config.cors.origin[0]}/verify-email?token=${token}`;

  const subject = 'Verify Your Email Address';
  const text = `
    Hi ${user.firstName || user.username},

    Please verify your email address by clicking the link below:

    ${verificationUrl}

    This link will expire in 24 hours.

    If you didn't create an account, please ignore this email.

    Best regards,
    Blog API Team
  `;

  const html = `
    <h1>Verify Your Email Address</h1>
    <p>Hi ${user.firstName || user.username},</p>
    <p>Please verify your email address by clicking the button below:</p>
    <p>
      <a href="${verificationUrl}"
         style="background-color: #4CAF50; color: white; padding: 14px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">
        Verify Email
      </a>
    </p>
    <p>Or copy and paste this link into your browser:</p>
    <p>${verificationUrl}</p>
    <p>This link will expire in 24 hours.</p>
    <p>If you didn't create an account, please ignore this email.</p>
    <br>
    <p>Best regards,<br>Blog API Team</p>
  `;

  return sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });
};

/**
 * Send password reset email
 * @param {Object} user - User object
 * @param {string} token - Reset token
 * @returns {Promise<boolean>}
 */
const sendPasswordResetEmail = async (user, token) => {
  const resetUrl = `${config.cors.origin[0]}/reset-password?token=${token}`;

  const subject = 'Password Reset Request';
  const text = `
    Hi ${user.firstName || user.username},

    You requested to reset your password. Click the link below to reset it:

    ${resetUrl}

    This link will expire in 1 hour.

    If you didn't request a password reset, please ignore this email and your password will remain unchanged.

    Best regards,
    Blog API Team
  `;

  const html = `
    <h1>Password Reset Request</h1>
    <p>Hi ${user.firstName || user.username},</p>
    <p>You requested to reset your password. Click the button below to reset it:</p>
    <p>
      <a href="${resetUrl}"
         style="background-color: #f44336; color: white; padding: 14px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">
        Reset Password
      </a>
    </p>
    <p>Or copy and paste this link into your browser:</p>
    <p>${resetUrl}</p>
    <p>This link will expire in 1 hour.</p>
    <p>If you didn't request a password reset, please ignore this email and your password will remain unchanged.</p>
    <br>
    <p>Best regards,<br>Blog API Team</p>
  `;

  return sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });
};

/**
 * Send password changed confirmation email
 * @param {Object} user - User object
 * @returns {Promise<boolean>}
 */
const sendPasswordChangedEmail = async (user) => {
  const subject = 'Password Changed Successfully';
  const text = `
    Hi ${user.firstName || user.username},

    Your password has been changed successfully.

    If you didn't make this change, please contact our support team immediately.

    Best regards,
    Blog API Team
  `;

  const html = `
    <h1>Password Changed Successfully</h1>
    <p>Hi ${user.firstName || user.username},</p>
    <p>Your password has been changed successfully.</p>
    <p><strong>If you didn't make this change, please contact our support team immediately.</strong></p>
    <br>
    <p>Best regards,<br>Blog API Team</p>
  `;

  return sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });
};

/**
 * Send notification email about new comment on user's post
 * @param {Object} user - Post author
 * @param {Object} post - Post object
 * @param {Object} comment - Comment object
 * @returns {Promise<boolean>}
 */
const sendNewCommentEmail = async (user, post, comment) => {
  const postUrl = `${config.cors.origin[0]}/posts/${post.slug}`;

  const subject = `New comment on your post: ${post.title}`;
  const text = `
    Hi ${user.firstName || user.username},

    Someone commented on your post "${post.title}":

    "${comment.content.substring(0, 100)}${comment.content.length > 100 ? '...' : ''}"

    View the comment: ${postUrl}

    Best regards,
    Blog API Team
  `;

  const html = `
    <h1>New Comment on Your Post</h1>
    <p>Hi ${user.firstName || user.username},</p>
    <p>Someone commented on your post "<strong>${post.title}</strong>":</p>
    <blockquote style="border-left: 4px solid #ccc; padding-left: 16px; margin: 16px 0;">
      ${comment.content.substring(0, 200)}${comment.content.length > 200 ? '...' : ''}
    </blockquote>
    <p>
      <a href="${postUrl}"
         style="background-color: #2196F3; color: white; padding: 10px 16px; text-decoration: none; border-radius: 4px; display: inline-block;">
        View Comment
      </a>
    </p>
    <br>
    <p>Best regards,<br>Blog API Team</p>
  `;

  return sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });
};

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
  sendNewCommentEmail,
};
