const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const User = require('../models/User');
const Report = require('../models/Report');
const Verification = require('../models/Verification');
const Location = require('../models/Location');
const Image = require('../models/Image');
const Rating = require('../models/Rating');
const db = require('../config/database');

// Constants for verified contributor suggestion
const MIN_REPORTS_FOR_VERIFIED = 5;
const MIN_APPROVAL_RATE = 0.8;

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

function saveBufferToFileAdmin(buffer, originalName) {
  const ext = path.extname(originalName) || '.jpg';
  const randomName = 'cat-' + crypto.randomBytes(16).toString('hex') + ext;
  const filePath = path.join(UPLOADS_DIR, randomName);
  fs.writeFileSync(filePath, buffer);
  return randomName;
}

const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const result = await User.findAll(parseInt(page), Math.min(parseInt(limit), 100));

    // Add report and data stats for each user
    for (const user of result.users) {
      const stats = await getUserReportStats(user.id);
      user.reports_submitted = stats.total;
      user.reports_approved = stats.verified;
      user.approval_rate = stats.total > 0 ? (stats.verified / stats.total) : 0;
      user.suggested_verified = stats.total >= MIN_REPORTS_FOR_VERIFIED && (stats.verified / stats.total) >= MIN_APPROVAL_RATE;

      // Get ratings count
      const ratingsResult = await db.query(
        `SELECT COUNT(*) as total FROM ratings WHERE user_id = $1`,
        [user.id]
      );
      user.ratings_count = parseInt(ratingsResult.rows[0].total);

      // Get verification votes count
      const verificationsResult = await db.query(
        `SELECT COUNT(*) as total FROM verifications WHERE user_id = $1`,
        [user.id]
      );
      user.verification_votes_count = parseInt(verificationsResult.rows[0].total);

      // Get location photos count
      const locationImagesResult = await db.query(
        `SELECT COUNT(*) as total FROM location_images WHERE user_id = $1`,
        [user.id]
      );
      user.location_photos_count = parseInt(locationImagesResult.rows[0].total);
    }

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users',
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);

    // Check if trying to delete own account
    if (req.user.id === id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete your own account',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Check if user is admin and if they are the last admin
    if (user.role === 'ADMIN') {
      const adminCount = await db.query(
        'SELECT COUNT(*) as count FROM users WHERE role = \'ADMIN\''
      );
      if (parseInt(adminCount.rows[0].count, 10) <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete the last remaining admin',
        });
      }
    }

    // Start a transaction to safely delete the user and all dependent data
    const client = await db.getClient();
    let filesToRemove = [];
    try {
      await client.query('BEGIN');

      // 1. Delete verification votes on the user's reports and the user's own votes
      await client.query(
        `DELETE FROM verifications
         WHERE user_id = $1
            OR report_id IN (SELECT id FROM reports WHERE user_id = $1)`,
        [id]
      );

      // 2. Delete ratings and recalculate average_rating for affected locations
      const ratedLocations = await client.query(
        `SELECT DISTINCT location_id FROM ratings WHERE user_id = $1`,
        [id]
      );
      await client.query(
        `DELETE FROM ratings WHERE user_id = $1`,
        [id]
      );
      for (const loc of ratedLocations.rows) {
        await Rating.updateAverageRating(loc.location_id, client);
      }

      // 3. Delete location image rows and remember their files
      const locationImages = await client.query(
        `SELECT filename FROM location_images WHERE user_id = $1`,
        [id]
      );
      filesToRemove = filesToRemove.concat(
        locationImages.rows.map((img) => img.filename).filter(Boolean)
      );
      await client.query(
        `DELETE FROM location_images WHERE user_id = $1`,
        [id]
      );

      // 4. Delete location photo rows and remember any local files
      const locationPhotos = await client.query(
        `SELECT photo_url FROM location_photos WHERE user_id = $1`,
        [id]
      );
      for (const photo of locationPhotos.rows) {
        if (photo.photo_url && !/^https?:\/\//i.test(photo.photo_url)) {
          filesToRemove.push(path.basename(photo.photo_url));
        }
      }
      await client.query(
        `DELETE FROM location_photos WHERE user_id = $1`,
        [id]
      );

      // 5. Delete the user's reports (their verification votes were removed above)
      await client.query(
        `DELETE FROM reports WHERE user_id = $1`,
        [id]
      );

      // 6. Keep locations the user created, but clear the creator reference
      await client.query(
        `UPDATE accessibility_locations SET created_by = NULL WHERE created_by = $1`,
        [id]
      );

      // 7. Clear any verified_by references to this user
      await client.query(
        `UPDATE users SET verified_by = NULL WHERE verified_by = $1`,
        [id]
      );

      // 8. Delete user
      await client.query(
        `DELETE FROM users WHERE id = $1`,
        [id]
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Delete user error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete user',
      });
    } finally {
      client.release();
    }

    // Remove files only after the database changes are committed
    for (const filename of filesToRemove) {
      try {
        fs.unlinkSync(path.join(UPLOADS_DIR, filename));
      } catch (err) {
        // File may not exist, ignore
      }
    }

    res.json({
      success: true,
      message: 'User deleted successfully',
      data: { userId: id },
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user',
    });
  }
};

async function getUserReportStats(userId) {
  const result = await db.query(
    `SELECT 
       COUNT(*) as total,
       COUNT(*) FILTER (WHERE status = 'verified') as verified,
       COUNT(*) FILTER (WHERE status = 'disputed') as disputed,
       COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
       COUNT(*) FILTER (WHERE status = 'pending') as pending
     FROM reports WHERE user_id = $1`,
    [userId]
  );
  return result.rows[0];
}

const getAllReports = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;

    const result = await Report.findAll({
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      status,
    });

    // Add verification counts to each report
    for (const report of result.reports) {
      const counts = await Verification.getCounts(report.id);
      report.verification_counts = counts;
    }

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Get all reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch reports',
    });
  }
};

const updateReportStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'verified', 'disputed', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be: pending, verified, disputed, or rejected',
      });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
      });
    }

    const updatedReport = await Report.updateStatus(id, status);

    // If verified, update location
    if (status === 'verified') {
      const counts = await Verification.getCounts(id);
      await Location.updateStats(report.location_id, {
        verified: true,
        verification_count: counts.verify_count,
      });
    }

    res.json({
      success: true,
      message: 'Report status updated successfully',
      data: { report: updatedReport },
    });
  } catch (error) {
    console.error('Update report status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update report status',
    });
  }
};

const updateVerifiedContributor = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_verified } = req.body;

    if (typeof is_verified !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_verified must be a boolean',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Prevent admin from changing their own verified status
    if (user.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot change your own verified contributor status',
      });
    }

    const updatedUser = await User.updateVerifiedContributor(id, is_verified, req.user.id);

    res.json({
      success: true,
      message: is_verified ? 'User marked as verified contributor' : 'Verified contributor status removed',
      data: { user: updatedUser },
    });
  } catch (error) {
    console.error('Update verified contributor error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update verified contributor status',
    });
  }
};

const getExamplePhotos = async (req, res) => {
  try {
    const photos = await Image.getCategoryImages();
    res.json({
      success: true,
      data: { photos },
    });
  } catch (error) {
    console.error('Get example photos error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch example photos',
    });
  }
};

const uploadExamplePhoto = async (req, res) => {
  try {
    const { feature_type } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required',
      });
    }

    if (!feature_type || !['Ramp', 'Kerb cut', 'Accessible entrance'].includes(feature_type)) {
      return res.status(400).json({
        success: false,
        message: 'Valid feature_type is required (Ramp, Kerb cut, Accessible entrance)',
      });
    }

    // Save buffer to disk with random filename
    const filename = saveBufferToFileAdmin(req.file.buffer, req.file.originalname);

    // Remove existing category image file if any
    const existing = await Image.getCategoryImage(feature_type);
    if (existing) {
      const filePath = path.join(UPLOADS_DIR, existing.filename);
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        // File may not exist, ignore
      }
    }

    const image = await Image.upsertCategoryImage(feature_type, filename, req.user.id);

    res.status(201).json({
      success: true,
      message: 'Category image uploaded successfully',
      data: { image },
    });
  } catch (error) {
    console.error('Upload category image error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload category image',
    });
  }
};

const deleteCategoryImage = async (req, res) => {
  try {
    const { feature_type } = req.params;

    const result = await Image.deleteCategoryImage(feature_type);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Category image not found',
      });
    }

    res.json({
      success: true,
      message: 'Category image deleted successfully',
    });
  } catch (error) {
    console.error('Delete category image error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete category image',
    });
  }
};

const getAllLocations = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, feature_type, verified, source } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(parseInt(limit, 10) || 20, 100));
    const offset = (pageNum - 1) * limitNum;

    const whereConditions = [];
    const params = [];
    let paramIndex = 1;

    if (feature_type) {
      whereConditions.push(`l.feature_type = $${paramIndex++}`);
      params.push(feature_type);
    }

    if (verified !== undefined && verified !== '') {
      const verifiedBool = verified === 'true' || verified === 'yes';
      whereConditions.push(`l.verified = $${paramIndex++}`);
      params.push(verifiedBool);
    }

    if (search) {
      whereConditions.push(`(l.name ILIKE $${paramIndex} OR l.address ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    // Source filter: 'seeded' = created_by IS NULL, 'community' = created_by IS NOT NULL
    if (source === 'seeded') {
      whereConditions.push(`l.created_by IS NULL`);
    } else if (source === 'community') {
      whereConditions.push(`l.created_by IS NOT NULL`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const countResult = await db.query(
      `SELECT COUNT(*) FROM accessibility_locations l ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const listParams = [...params, limitNum, offset];
    const locationsResult = await db.query(
      `SELECT
         l.id,
         l.name,
         l.address,
         l.feature_type,
         l.verified,
         l.created_by,
         u.name AS creator_name,
         COALESCE((SELECT AVG(r.rating) FROM ratings r WHERE r.location_id = l.id), 0)::numeric(3,2)::double precision AS average_rating,
         (SELECT COUNT(*)::int FROM ratings r WHERE r.location_id = l.id) AS rating_count,
         (SELECT COUNT(*)::int FROM location_images li WHERE li.location_id = l.id) AS photo_count,
         (SELECT COUNT(*)::int FROM reports rp WHERE rp.location_id = l.id) AS report_count
       FROM accessibility_locations l
       LEFT JOIN users u ON l.created_by = u.id
       ${whereClause}
       ORDER BY l.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      listParams
    );

    res.json({
      success: true,
      data: {
        locations: locationsResult.rows,
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('Get all locations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch locations',
    });
  }
};

const getLocationDetail = async (req, res) => {
  try {
    const { id } = req.params;

    // Get location detail with creator info
    const location = await Location.findById(id);
    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Location not found',
      });
    }

    // Get ratings with user info
    const ratingsResult = await Rating.findByLocation(id, { page: 1, limit: 1000 });

    // Get photos with uploader info
    const photosResult = await db.query(
      `SELECT li.id, li.filename, li.alt_text,
              u.name AS uploader_name, u.email AS uploader_email, li.created_at
       FROM location_images li
       LEFT JOIN users u ON li.user_id = u.id
       WHERE li.location_id = $1
       ORDER BY li.created_at DESC`,
      [id]
    );

    // Get reports with author info and verification counts
    const reportsResult = await db.query(
      `SELECT r.id, r.report_type, r.description, r.status,
              u.name AS author_name, u.email AS author_email, r.created_at
       FROM reports r
       LEFT JOIN users u ON r.user_id = u.id
       WHERE r.location_id = $1
       ORDER BY r.created_at DESC`,
      [id]
    );

    const reports = [];
    for (const report of reportsResult.rows) {
      const counts = await Verification.getCounts(report.id);
      reports.push({
        id: report.id,
        report_type: report.report_type,
        description: report.description,
        status: report.status,
        author_name: report.author_name,
        author_email: report.author_email,
        created_at: report.created_at,
        verification_counts: {
          verify_count: parseInt(counts.verify_count, 10) || 0,
          dispute_count: parseInt(counts.dispute_count, 10) || 0,
        },
      });
    }

    res.json({
      success: true,
      data: {
        location: {
          id: location.id,
          name: location.name,
          address: location.address,
          description: location.description,
          feature_type: location.feature_type,
          latitude: location.latitude,
          longitude: location.longitude,
          verified: location.verified,
          created_at: location.created_at,
          created_by: location.created_by,
          creator_name: location.creator_name || null,
          creator_email: location.creator_email || null,
          average_rating: ratingsResult.average_rating,
          rating_count: ratingsResult.total_ratings,
        },
        photos: photosResult.rows.map((photo) => ({
          id: photo.id,
          filename: photo.filename,
          alt_text: photo.alt_text,
          uploader_name: photo.uploader_name,
          uploader_email: photo.uploader_email,
          created_at: photo.created_at,
        })),
        reports,
        ratings: ratingsResult.ratings.map((rating) => ({
          id: rating.id,
          rating: rating.rating,
          comment: rating.comment,
          user_name: rating.user_name,
          created_at: rating.created_at,
        })),
      },
    });
  } catch (error) {
    console.error('Get location detail error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch location details',
    });
  }
};

module.exports = {
  getUsers,
  getAllReports,
  updateReportStatus,
  updateVerifiedContributor,
  getExamplePhotos,
  uploadExamplePhoto,
  deleteCategoryImage,
  deleteUser,
  getAllLocations,
  getLocationDetail,
  MIN_REPORTS_FOR_VERIFIED,
  MIN_APPROVAL_RATE,
};