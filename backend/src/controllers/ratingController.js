const Rating = require('../models/Rating');
const Location = require('../models/Location');

const getRatings = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const location = await Location.findById(id);
    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found',
      });
    }

    const result = await Rating.findByLocation(id, {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Get ratings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ratings',
    });
  }
};

const createRating = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;
    const user_id = req.user.id;

    const location = await Location.findById(id);
    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found',
      });
    }

    // Check if user already rated
    const existingRating = await Rating.findByLocationAndUser(id, user_id);
    if (existingRating) {
      return res.status(409).json({
        success: false,
        message: 'You have already rated this location',
      });
    }

    const newRating = await Rating.create({
      location_id: parseInt(id),
      user_id,
      rating: parseInt(rating),
      comment,
    });

    // Update location average rating
    await Rating.updateAverageRating(id);

    res.status(201).json({
      success: true,
      message: 'Rating submitted successfully',
      data: { rating: newRating },
    });
  } catch (error) {
    console.error('Create rating error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit rating',
    });
  }
};

module.exports = {
  getRatings,
  createRating,
};