const db = require('../config/database');

const Photo = {
  async create({ location_id, user_id, photo_url, is_example = false, feature_type }) {
    const result = await db.query(
      `INSERT INTO location_photos (location_id, user_id, photo_url, is_example, feature_type)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [location_id, user_id, photo_url, is_example, feature_type]
    );
    return result.rows[0];
  },

  async findByLocation(location_id) {
    const result = await db.query(
      `SELECT p.*, u.name as uploader_name
       FROM location_photos p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.location_id = $1
       ORDER BY p.created_at DESC`,
      [location_id]
    );
    return result.rows;
  },

  async findExamples() {
    const result = await db.query(
      `SELECT * FROM location_photos
       WHERE is_example = true
       ORDER BY created_at DESC`
    );
    return result.rows;
  },

  async findExampleByFeatureType(feature_type) {
    const result = await db.query(
      `SELECT * FROM location_photos
       WHERE is_example = true AND feature_type = $1
       ORDER BY created_at DESC LIMIT 1`,
      [feature_type]
    );
    return result.rows[0];
  },

  async delete(id) {
    const result = await db.query(
      'DELETE FROM location_photos WHERE id = $1 RETURNING id',
      [id]
    );
    return result.rows[0];
  },
};

module.exports = Photo;