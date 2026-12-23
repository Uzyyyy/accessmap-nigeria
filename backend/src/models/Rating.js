const db = require('../config/database');

const Rating = {
  async create({ location_id, user_id, rating, comment }) {
    const result = await db.query(
      `INSERT INTO ratings (location_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (location_id, user_id) 
       DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [location_id, user_id, rating, comment]
    );
    return result.rows[0];
  },

  async findByLocation(location_id, { page = 1, limit = 20 }) {
    const offset = (page - 1) * limit;
    
    const countResult = await db.query(
      'SELECT COUNT(*) FROM ratings WHERE location_id = $1',
      [location_id]
    );

    const result = await db.query(
      `SELECT r.*, u.name as user_name
       FROM ratings r
       JOIN users u ON r.user_id = u.id
       WHERE r.location_id = $1
       ORDER BY r.created_at DESC
       LIMIT $2 OFFSET $3`,
      [location_id, limit, offset]
    );

    // Get average rating
    const avgResult = await db.query(
      'SELECT AVG(rating)::numeric(3,2) as average_rating, COUNT(*) as total_ratings FROM ratings WHERE location_id = $1',
      [location_id]
    );

    return {
      ratings: result.rows,
      average_rating: parseFloat(avgResult.rows[0].average_rating) || 0,
      total_ratings: parseInt(avgResult.rows[0].total_ratings) || 0,
      page,
      limit,
      totalPages: Math.ceil(countResult.rows[0].count / limit),
    };
  },

  async findByLocationAndUser(location_id, user_id) {
    const result = await db.query(
      'SELECT * FROM ratings WHERE location_id = $1 AND user_id = $2',
      [location_id, user_id]
    );
    return result.rows[0];
  },

  async updateAverageRating(location_id, client = null) {
    const executor = client || db;
    const result = await executor.query(
      `UPDATE accessibility_locations 
       SET average_rating = (
         SELECT AVG(rating)::numeric(3,2) FROM ratings WHERE location_id = $1
       )
       WHERE id = $1
       RETURNING average_rating`,
      [location_id]
    );
    return result.rows[0];
  },
};

module.exports = Rating;