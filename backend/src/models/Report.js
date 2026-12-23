const db = require('../config/database');

const Report = {
  async create({ location_id, user_id, report_type, description, client_request_id }) {
    const result = await db.query(
      `INSERT INTO reports (location_id, user_id, report_type, description, client_request_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [location_id, user_id, report_type, description, client_request_id || null]
    );
    return result.rows[0];
  },

  async findByClientRequestId(user_id, client_request_id) {
    const result = await db.query(
      `SELECT * FROM reports WHERE user_id = $1 AND client_request_id = $2 LIMIT 1`,
      [user_id, client_request_id]
    );
    return result.rows[0];
  },

async findById(id) {
    const result = await db.query(
      `SELECT r.*, l.name as location_name, l.feature_type as location_feature_type,
               u.name as reporter_name, u.email as reporter_email, u.is_verified_contributor as reporter_verified_contributor
        FROM reports r
        JOIN accessibility_locations l ON r.location_id = l.id
        JOIN users u ON r.user_id = u.id
        WHERE r.id = $1`,
      [id]
    );
    return result.rows[0];
  },

  async findAll({ page = 1, limit = 20, status, location_id, user_id }) {
    const offset = (page - 1) * limit;
    let whereConditions = [];
    let params = [];
    let paramIndex = 1;

    if (status) {
      whereConditions.push(`r.status = $${paramIndex++}`);
      params.push(status);
    }

    if (location_id) {
      whereConditions.push(`r.location_id = $${paramIndex++}`);
      params.push(location_id);
    }

    if (user_id) {
      whereConditions.push(`r.user_id = $${paramIndex++}`);
      params.push(user_id);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const countResult = await db.query(
      `SELECT COUNT(*) FROM reports r ${whereClause}`,
      params
    );

params.push(limit, offset);
    const result = await db.query(
      `SELECT r.*, l.name as location_name, l.feature_type as location_feature_type,
               u.name as reporter_name, u.is_verified_contributor as reporter_verified_contributor
        FROM reports r
        JOIN accessibility_locations l ON r.location_id = l.id
        JOIN users u ON r.user_id = u.id
        ${whereClause}
        ORDER BY r.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      params
    );

    return {
      reports: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      limit,
      totalPages: Math.ceil(countResult.rows[0].count / limit),
    };
  },

  async updateStatus(id, status) {
    const result = await db.query(
      `UPDATE reports SET status = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2 
       RETURNING *`,
      [status, id]
    );
    return result.rows[0];
  },

  async getVerificationCounts(reportId) {
    const result = await db.query(
      `SELECT 
         COUNT(*) FILTER (WHERE vote = 'verify') as verify_count,
         COUNT(*) FILTER (WHERE vote = 'dispute') as dispute_count
       FROM verifications WHERE report_id = $1`,
      [reportId]
    );
    return result.rows[0];
  },

  async hasUserVoted(reportId, userId) {
    const result = await db.query(
      'SELECT vote FROM verifications WHERE report_id = $1 AND user_id = $2',
      [reportId, userId]
    );
    return result.rows[0];
  },
};

module.exports = Report;