const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const locationController = require('../controllers/locationController');
const { validateLocation, validateIdParam, validatePagination, validateOptionalClientRequestId } = require('../middleware/validation');
const { authMiddleware, adminMiddleware, optionalAuth } = require('../middleware/auth');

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
  'image/webp': [0x52, 0x49, 0x46, 0x46], // RIFF header, WEBP checked at offset 8
};

function validateImageFile(file) {
  // Check MIME type
  if (!ALLOWED_MIMES.includes(file.mimetype)) {
    return { valid: false, error: 'Only JPEG, PNG and WebP images are allowed' };
  }

  // Check size (max 5 MB)
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    return { valid: false, error: 'Image must be 5 MB or smaller' };
  }

  // Check magic bytes (file signature)
  const buffer = file.buffer;
  const expected = MAGIC_BYTES[file.mimetype];

  if (file.mimetype === 'image/webp') {
    // WebP: RIFF header + WEBP at offset 8
    if (buffer.length < 12) return { valid: false, error: 'Invalid WebP file' };
    const isRiff = MAGIC_BYTES['image/webp'].every((b, i) => buffer[i] === b);
    const isWebp = buffer.toString('ascii', 8, 12) === 'WEBP';
    if (!isRiff || !isWebp) {
      return { valid: false, error: 'Invalid WebP file signature' };
    }
  } else {
    // JPEG and PNG: check leading magic bytes
    const hasMagic = expected.every((b, i) => buffer[i] === b);
    if (!hasMagic) {
      return { valid: false, error: 'Invalid image file signature' };
    }
  }

  return { valid: true };
}

// Multer with memory storage - files are in req.file.buffer
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function saveBufferToFile(buffer, originalName) {
  const ext = path.extname(originalName) || '.jpg';
  const randomName = 'img-' + crypto.randomBytes(16).toString('hex') + ext;
  const filePath = path.join(uploadsDir, randomName);
  fs.writeFileSync(filePath, buffer);
  return randomName;
}

router.get('/', optionalAuth, validatePagination, locationController.getLocations);
router.get('/:id', optionalAuth, validateIdParam(), locationController.getLocationById);
router.post('/', authMiddleware, validateLocation, locationController.createLocation);
router.post('/community', authMiddleware, validateOptionalClientRequestId, locationController.createLocationWithReport);
router.delete('/:id', authMiddleware, adminMiddleware, validateIdParam(), locationController.deleteLocation);

// Location image endpoints
router.post(
  '/:id/images',
  authMiddleware,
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
  validateOptionalClientRequestId,
  locationController.uploadLocationImage
);
router.get('/:id/images', validateIdParam(), locationController.getLocationImages);
router.delete('/images/:imageId', authMiddleware, validateIdParam('imageId'), locationController.deleteLocationImage);

module.exports = router;