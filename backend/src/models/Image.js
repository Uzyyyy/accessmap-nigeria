const db = require('../config/database');
const path = require('path');
const fs = require('fs');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

const Image = {
  async createLocationImage({ location_id, user_id, filename, alt_text, client_request_id }) {
    const result = await db.query(
      `INSERT INTO location_images (location_id, user_id, filename, alt_text, client_request_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [location_id, user_id, filename, alt_text, client_request_id || null]
    );
    return result.rows[0];
  },

  async findByClientRequestId(user_id, client_request_id) {
    const result = await db.query(
      `SELECT * FROM location_images
       WHERE user_id = $1 AND client_request_id = $2
       LIMIT 1`,
      [user_id, client_request_id]
    );
    return result.rows[0];
  },

  async getLocationImages(location_id) {
    const result = await db.query(
      `SELECT li.*, u.name as uploader_name
       FROM location_images li
       LEFT JOIN users u ON li.user_id = u.id
       WHERE li.location_id = $1
       ORDER BY li.created_at DESC`,
      [location_id]
    );
    return result.rows;
  },

  async deleteLocationImage(id, user_id, isAdmin) {
    // First check the image exists and get its details
    const image = await db.query(
      'SELECT * FROM location_images WHERE id = $1',
      [id]
    );
    if (image.rows.length === 0) return null;

    const img = image.rows[0];

    // Check authorization: uploader or admin can delete
    if (!isAdmin && img.user_id !== user_id) {
      return { unauthorized: true };
    }

    const result = await db.query(
      'DELETE FROM location_images WHERE id = $1 RETURNING filename',
      [id]
    );

    // Try to delete the file from disk
    if (result.rows.length > 0) {
      const filePath = path.join(UPLOADS_DIR, result.rows[0].filename);
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        // File may not exist, ignore
      }
    }

    return result.rows[0];
  },

  async getCategoryImages() {
    const result = await db.query(
      'SELECT * FROM category_images ORDER BY feature_type'
    );
    return result.rows;
  },

  async getCategoryImage(feature_type) {
    const result = await db.query(
      'SELECT * FROM category_images WHERE feature_type = $1',
      [feature_type]
    );
    return result.rows[0];
  },

  async upsertCategoryImage(feature_type, filename, user_id) {
    const result = await db.query(
      `INSERT INTO category_images (feature_type, filename, updated_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (feature_type)
       DO UPDATE SET filename = $2, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [feature_type, filename]
    );
    return result.rows[0];
  },

  async deleteCategoryImage(feature_type) {
    const image = await this.getCategoryImage(feature_type);
    if (!image) return null;

    const result = await db.query(
      'DELETE FROM category_images WHERE feature_type = $1 RETURNING filename',
      [feature_type]
    );

    if (result.rows.length > 0) {
      const filePath = path.join(UPLOADS_DIR, result.rows[0].filename);
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        // File may not exist, ignore
      }
    }

    return result.rows[0];
  },
};

module.exports = Image;