const express = require('express');
const router = express.Router();
const ratingController = require('../controllers/ratingController');
const { validateRating, validateIdParam, validatePagination } = require('../middleware/validation');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

router.get('/:id/ratings', optionalAuth, validateIdParam(), validatePagination, ratingController.getRatings);
router.post('/:id/ratings', authMiddleware, validateRating, ratingController.createRating);

module.exports = router;