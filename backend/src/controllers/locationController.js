const Location = require('../models/Location');
const Rating = require('../models/Rating');
const Image = require('../models/Image');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function saveBufferToFile(buffer, originalName) {
  const ext = path.extname(originalName) || '.jpg';
  const randomName = 'img-' + crypto.randomBytes(16).toString('hex') + ext;
  const filePath = path.join(uploadsDir, randomName);
  fs.writeFileSync(filePath, buffer);
  return randomName;
}

const getLocations = async (req, res) => {
  try {
    const { page = 1, limit = 20, feature_type, verified, search, lat, lng, radius } = req.query;

    const result = await Location.findAll({
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      feature_type,
      verified: verified !== undefined ? verified === 'true' : undefined,
      search,
      lat: lat ? parseFloat(lat) : undefined,
      lng: lng ? parseFloat(lng) : undefined,
      radius: radius ? parseInt(radius) : undefined,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Get locations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch locations',
    });
  }
};

const getLocationById = async (req, res) => {
  try {
    const { id } = req.params;
    const location = await Location.findById(id);

    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found',
      });
    }

    // Get ratings for this location
    const ratings = await Rating.findByLocation(id, { page: 1, limit: 10 });

    // Get images for this location
    const images = await Image.getLocationImages(id);

    res.json({
      success: true,
      data: {
        location,
        ratings: ratings.ratings,
        average_rating: ratings.average_rating,
        total_ratings: ratings.total_ratings,
        images,
      },
    });
  } catch (error) {
    console.error('Get location error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch location',
    });
  }
};

const createLocation = async (req, res) => {
  try {
    const { name, description, address, feature_type, latitude, longitude } = req.body;
    const created_by = req.user.id;

    const location = await Location.create({
      name,
      description,
      address,
      feature_type,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      created_by,
    });

    res.status(201).json({
      success: true,
      message: 'Location created successfully',
      data: { location },
    });
  } catch (error) {
    console.error('Create location error:', error);
    if (error.code === 'OUTSIDE_LAGOS') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to create location',
    });
  }
};

const createLocationWithReport = async (req, res) => {
  try {
    const { name, description, address, feature_type, latitude, longitude, report_description, client_request_id } = req.body;
    const created_by = req.user.id;

    if (client_request_id) {
      const existing = await Location.findByClientRequestId(created_by, client_request_id);
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Location and report created successfully',
          data: { location: existing },
        });
      }
    }

    const result = await Location.createWithReport({
      name,
      description,
      address,
      feature_type,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      created_by,
      report_description,
      client_request_id: client_request_id || null,
    });

    res.status(201).json({
      success: true,
      message: 'Location and report created successfully',
      data: result,
    });
  } catch (error) {
    console.error('Create location with report error:', error);
    if (error.code === 'OUTSIDE_LAGOS') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to create location and report',
    });
  }
};

const deleteLocation = async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = await Location.delete(parseInt(id));
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Location not found or cannot be deleted (seeded data)',
      });
    }

    res.json({
      success: true,
      message: 'Location deleted successfully',
    });
  } catch (error) {
    console.error('Delete location error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete location',
    });
  }
};

const uploadLocationImage = async (req, res) => {
  try {
    const { id } = req.params;
    const { alt_text, client_request_id } = req.body;

    if (!alt_text || !alt_text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Alt text is required',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required',
      });
    }

    if (client_request_id) {
      const existing = await Image.findByClientRequestId(req.user.id, client_request_id);
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Image uploaded successfully',
          data: { image: existing },
        });
      }
    }

    // Save buffer to disk with random filename
    const filename = saveBufferToFile(req.file.buffer, req.file.originalname);

    // Verify location exists
    const location = await Location.findById(id);
    if (!location) {
      // Clean up orphaned file
      try { fs.unlinkSync(path.join(uploadsDir, filename)); } catch (e) {}
      return res.status(404).json({
        success: false,
        message: 'Location not found',
      });
    }

    // Check max 3 images per location
    const existing = await Image.getLocationImages(id);
    if (existing.length >= 3) {
      // Clean up orphaned file
      try { fs.unlinkSync(path.join(uploadsDir, filename)); } catch (e) {}
      return res.status(400).json({
        success: false,
        message: 'Maximum of 3 images per location reached',
      });
    }

    const image = await Image.createLocationImage({
      location_id: parseInt(id),
      user_id: req.user.id,
      filename,
      alt_text: alt_text.trim(),
      client_request_id: client_request_id || null,
    });

    res.status(201).json({
      success: true,
      message: 'Image uploaded successfully',
      data: { image },
    });
  } catch (error) {
    console.error('Upload location image error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload image',
    });
  }
};

const getLocationImages = async (req, res) => {
  try {
    const { id } = req.params;
    const images = await Image.getLocationImages(id);

    res.json({
      success: true,
      data: { images },
    });
  } catch (error) {
    console.error('Get location images error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch images',
    });
  }
};

const deleteLocationImage = async (req, res) => {
  try {
    const imageId = parseInt(req.params.imageId);

    const result = await Image.deleteLocationImage(imageId, req.user.id, req.user.role === 'ADMIN');

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Image not found',
      });
    }

    if (result.unauthorized) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own images',
      });
    }

    res.json({
      success: true,
      message: 'Image deleted successfully',
    });
  } catch (error) {
    console.error('Delete location image error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete image',
    });
  }
};

const getCategoryImages = async (req, res) => {
  try {
    const images = await Image.getCategoryImages();
    res.json({
      success: true,
      data: { images },
    });
  } catch (error) {
    console.error('Get category images error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch category images',
    });
  }
};

module.exports = {
  getLocations,
  getLocationById,
  createLocation,
  createLocationWithReport,
  uploadLocationImage,
  getLocationImages,
  deleteLocationImage,
  deleteLocation,
  getCategoryImages,
};