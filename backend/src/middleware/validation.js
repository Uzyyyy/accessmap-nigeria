const { validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg,
        value: err.value,
      })),
    });
  }
  next();
};

const validateRegister = [
  require('express-validator').body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 255 }).withMessage('Name must be between 2 and 255 characters'),
  require('express-validator').body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  require('express-validator').body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[a-z]/).withMessage('Password must contain at least one lowercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number'),
  handleValidationErrors,
];

const validateLogin = [
  require('express-validator').body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  require('express-validator').body('password')
    .notEmpty().withMessage('Password is required'),
  handleValidationErrors,
];

const validateLocation = [
  require('express-validator').body('name')
    .trim()
    .notEmpty().withMessage('Location name is required')
    .isLength({ max: 255 }).withMessage('Name must not exceed 255 characters'),
  require('express-validator').body('feature_type')
    .notEmpty().withMessage('Feature type is required')
    .isIn(['Ramp', 'Kerb cut', 'Accessible entrance']).withMessage('Invalid feature type. Must be: Ramp, Kerb cut, or Accessible entrance'),
  require('express-validator').body('latitude')
    .notEmpty().withMessage('Latitude is required')
    .isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude. Must be between -90 and 90'),
  require('express-validator').body('longitude')
    .notEmpty().withMessage('Longitude is required')
    .isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude. Must be between -180 and 180'),
  require('express-validator').body('description')
    .optional()
    .isLength({ max: 1000 }).withMessage('Description must not exceed 1000 characters'),
  require('express-validator').body('address')
    .optional()
    .isLength({ max: 500 }).withMessage('Address must not exceed 500 characters'),
  handleValidationErrors,
];

const validateReport = [
  require('express-validator').body('location_id')
    .notEmpty().withMessage('Location ID is required')
    .isInt({ min: 1 }).withMessage('Location ID must be a positive integer'),
  require('express-validator').body('report_type')
    .notEmpty().withMessage('Report type is required')
    .isIn(['New Location', 'Update Location', 'Issue']).withMessage('Invalid report type'),
  require('express-validator').body('description')
    .optional()
    .isLength({ max: 1000 }).withMessage('Description must not exceed 1000 characters'),
  require('express-validator').body('client_request_id')
    .optional()
    .isUUID().withMessage('Invalid client request id'),
  handleValidationErrors,
];

const validateOptionalClientRequestId = [
  require('express-validator').body('client_request_id')
    .optional()
    .isUUID().withMessage('Invalid client request id'),
  handleValidationErrors,
];

const validateVerification = [
  require('express-validator').param('id')
    .isInt({ min: 1 }).withMessage('Invalid report ID'),
  handleValidationErrors,
];

const validateRating = [
  require('express-validator').param('id')
    .isInt({ min: 1 }).withMessage('Invalid location ID'),
  require('express-validator').body('rating')
    .notEmpty().withMessage('Rating is required')
    .isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  require('express-validator').body('comment')
    .optional()
    .isLength({ max: 500 }).withMessage('Comment must not exceed 500 characters'),
  handleValidationErrors,
];

const validateIdParam = (paramName = 'id') => [
  require('express-validator').param(paramName)
    .isInt({ min: 1 }).withMessage(`Invalid ${paramName}`),
  handleValidationErrors,
];

const validatePagination = [
  require('express-validator').query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Page must be a positive integer')
    .toInt(),
  require('express-validator').query('limit')
    .optional()
    .isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
    .toInt(),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  validateRegister,
  validateLogin,
  validateLocation,
  validateReport,
  validateOptionalClientRequestId,
  validateVerification,
  validateRating,
  validateIdParam,
  validatePagination,
};