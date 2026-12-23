const db = require('../config/database');

const Verification = {
  async create({ report_id, user_id, vote }) {
    const result = await db.query(
      `INSERT INTO verifications (report_id, user_id, vote)
       VALUES ($1, $2, $3)
       ON CONFLICT (report_id, user_id) 
       DO UPDATE SET vote = EXCLUDED.vote, created_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [report_id, user_id, vote]
    );
    return result.rows[0];
  },

  async findByReportAndUser(report_id, user_id) {
    const result = await db.query(
      'SELECT * FROM verifications WHERE report_id = $1 AND user_id = $2',
      [report_id, user_id]
    );
    return result.rows[0];
  },

  async getCounts(report_id) {
    const result = await db.query(
      `SELECT 
         COUNT(*) FILTER (WHERE vote = 'verify') as verify_count,
         COUNT(*) FILTER (WHERE vote = 'dispute') as dispute_count
       FROM verifications WHERE report_id = $1`,
      [report_id]
    );
    return result.rows[0];
  },
};

module.exports = Verification;