const db = require('../config/database');
const bcrypt = require('bcryptjs');

const User = {
  async create({ name, email, password, role = 'USER' }) {
    const password_hash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [name, email.toLowerCase(), password_hash, role]
    );
    return result.rows[0];
  },

  async findByEmail(email) {
    const result = await db.query(
      'SELECT id, name, email, password_hash, role, created_at, is_verified_contributor, verified_contributor_at, verified_by FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    return result.rows[0];
  },

  async findById(id) {
    const result = await db.query(
      'SELECT id, name, email, role, created_at, is_verified_contributor, verified_contributor_at, verified_by FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0];
  },

  async findAll(page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const result = await db.query(
      `SELECT id, name, email, role, created_at, is_verified_contributor, verified_contributor_at, verified_by
       FROM users 
       ORDER BY created_at DESC 
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    const countResult = await db.query('SELECT COUNT(*) FROM users');
    return {
      users: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      limit,
      totalPages: Math.ceil(countResult.rows[0].count / limit),
    };
  },

  async updateRole(id, role) {
    const result = await db.query(
      `UPDATE users SET role = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2 
       RETURNING id, name, email, role, created_at, is_verified_contributor, verified_contributor_at, verified_by`,
      [role, id]
    );
    return result.rows[0];
  },

  async updateVerifiedContributor(id, isVerified, verifiedBy) {
    const verifiedAt = isVerified ? 'CURRENT_TIMESTAMP' : 'NULL';
    const verifiedByValue = isVerified ? verifiedBy : 'NULL';
    const result = await db.query(
      `UPDATE users 
       SET is_verified_contributor = $1, 
           verified_contributor_at = ${verifiedAt},
           verified_by = ${verifiedByValue},
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2 
       RETURNING id, name, email, role, created_at, is_verified_contributor, verified_contributor_at, verified_by`,
      [isVerified, id]
    );
    return result.rows[0];
  },

  async verifyPassword(user, password) {
    return bcrypt.compare(password, user.password_hash);
  },

  async updatePassword(id, newPassword) {
    const password_hash = await bcrypt.hash(newPassword, 12);
    await db.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [password_hash, id]
    );
  },
};

module.exports = User;