const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const adminController = require('../controllers/adminController');
const { validateIdParam, validatePagination } = require('../middleware/validation');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const { body } = require('express-validator');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Allowed MIME types and their magic bytes
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAGIC_BYTES = {
  'image/jpeg': [0xFF, 0xD8, 0xFF],
  'image/png': [0x89, 0x50, 0x4E, 0x47],
  'image/webp': [0x52, 0x49, 0x46, 0x46],
};

function validateImageFile(file) {
  if (!ALLOWED_MIMES.includes(file.mimetype)) {
    return { valid: false, error: 'Only JPEG, PNG and WebP images are allowed' };
  }

  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    return { valid: false, error: 'Image must be 5 MB or smaller' };
  }

  const buffer = file.buffer;
  const expected = MAGIC_BYTES[file.mimetype];

  if (file.mimetype === 'image/webp') {
    if (buffer.length < 12) return { valid: false, error: 'Invalid WebP file' };
    const isRiff = MAGIC_BYTES['image/webp'].every((b, i) => buffer[i] === b);
    const isWebp = buffer.toString('ascii', 8, 12) === 'WEBP';
    if (!isRiff || !isWebp) {
      return { valid: false, error: 'Invalid WebP file signature' };
    }
  } else {
    const hasMagic = expected.every((b, i) => buffer[i] === b);
    if (!hasMagic) {
      return { valid: false, error: 'Invalid image file signature' };
    }
  }

  return { valid: true };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// All admin routes require admin role
router.use(authMiddleware, adminMiddleware);

router.get('/users', validatePagination, adminController.getUsers);
router.get('/reports', validatePagination, adminController.getAllReports);
router.patch('/reports/:id', 
  validateIdParam(),
  body('status')
    .notEmpty().withMessage('Status is required')
    .isIn(['pending', 'verified', 'disputed', 'rejected']).withMessage('Invalid status'),
  adminController.updateReportStatus
);
router.patch('/users/:id/verified-contributor',
  validateIdParam(),
  body('is_verified')
    .notEmpty().withMessage('is_verified is required')
    .isBoolean().withMessage('is_verified must be a boolean'),
  adminController.updateVerifiedContributor
);

// Delete user (admin only)
router.delete('/users/:id', validateIdParam(), adminController.deleteUser);

// Category image endpoints (admin only)
router.put(
  '/example-photos/:feature_type',
  upload.single('image'),
  (req, res, next) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required',
      });
    }
    const validation = validateImageFile(req.file);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }
    next();
  },
  adminController.uploadExamplePhoto
);
router.delete('/example-photos/:feature_type', adminController.deleteCategoryImage);

// Admin locations endpoints (admin only)
router.get('/locations', validatePagination, adminController.getAllLocations);
router.get('/locations/:id', validateIdParam(), adminController.getLocationDetail);

module.exports = router;