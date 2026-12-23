const db = require('../config/database');

// Lagos, Nigeria bounding box for validation
const LAGOS_BOUNDS = {
  minLat: 6.20,
  maxLat: 6.70,
  minLng: 3.00,
  maxLng: 3.80,
};

function isWithinLagos(latitude, longitude) {
  return (
    latitude >= LAGOS_BOUNDS.minLat &&
    latitude <= LAGOS_BOUNDS.maxLat &&
    longitude >= LAGOS_BOUNDS.minLng &&
    longitude <= LAGOS_BOUNDS.maxLng
  );
}

// Simple haversine formula for distance calculation (in meters)
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const Location = {
  async create({ name, description, address, feature_type, latitude, longitude, created_by }) {
    if (!isWithinLagos(latitude, longitude)) {
      const error = new Error('Location must be within Lagos, Nigeria');
      error.code = 'OUTSIDE_LAGOS';
      throw error;
    }
    const result = await db.query(
      `INSERT INTO accessibility_locations 
       (name, description, address, feature_type, latitude, longitude, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [name, description, address, feature_type, latitude, longitude, created_by]
    );
    return result.rows[0];
  },

  async createWithReport({ name, description, address, feature_type, latitude, longitude, created_by, report_description, client_request_id }) {
    if (!isWithinLagos(latitude, longitude)) {
      const error = new Error('Location must be within Lagos, Nigeria');
      error.code = 'OUTSIDE_LAGOS';
      throw error;
    }
    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      const locationResult = await client.query(
        `INSERT INTO accessibility_locations 
         (name, description, address, feature_type, latitude, longitude, created_by, verified, client_request_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8)
         RETURNING *`,
        [name, description, address, feature_type, latitude, longitude, created_by, client_request_id || null]
      );
      const location = locationResult.rows[0];

      await client.query(
        `INSERT INTO reports (location_id, user_id, report_type, description, status)
         VALUES ($1, $2, 'New Location', $3, 'pending')`,
        [location.id, created_by, report_description || `New ${feature_type} reported by community member`]
      );

      await client.query('COMMIT');
      return { location };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async findByClientRequestId(created_by, client_request_id) {
    const result = await db.query(
      `SELECT * FROM accessibility_locations
       WHERE created_by = $1 AND client_request_id = $2
       LIMIT 1`,
      [created_by, client_request_id]
    );
    return result.rows[0];
  },

  async findById(id) {
    const result = await db.query(
      `SELECT l.*, u.name as creator_name, u.email as creator_email
       FROM accessibility_locations l
       LEFT JOIN users u ON l.created_by = u.id
       WHERE l.id = $1`,
      [id]
    );
    return result.rows[0];
  },

  async findAll({ page = 1, limit = 20, feature_type, verified, search, lat, lng, radius }) {
    const offset = (page - 1) * limit;
    let whereConditions = [];
    let params = [];
    let paramIndex = 1;

    if (feature_type) {
      whereConditions.push(`l.feature_type = $${paramIndex++}`);
      params.push(feature_type);
    }

    if (verified !== undefined) {
      whereConditions.push(`l.verified = $${paramIndex++}`);
      params.push(verified);
    }

    if (search) {
      whereConditions.push(`(l.name ILIKE $${paramIndex} OR l.address ILIKE $${paramIndex} OR l.description ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const countResult = await db.query(
      `SELECT COUNT(*) FROM accessibility_locations l ${whereClause}`,
      params
    );

    params.push(limit, offset);
    const result = await db.query(
      `SELECT l.*, u.name as creator_name
       FROM accessibility_locations l
       LEFT JOIN users u ON l.created_by = u.id
       ${whereClause}
       ORDER BY l.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      params
    );

    let locations = result.rows;

    // Filter by distance in JavaScript if lat/lng/radius provided
    if (lat && lng && radius) {
      locations = locations.filter(loc => {
        const distance = haversineDistance(lat, lng, loc.latitude, loc.longitude);
        return distance <= radius;
      });
    }

    return {
      locations,
      total: parseInt(countResult.rows[0].count),
      page,
      limit,
      totalPages: Math.ceil(countResult.rows[0].count / limit),
    };
  },

  async update(id, updates) {
    const allowedFields = ['name', 'description', 'address', 'feature_type', 'latitude', 'longitude'];
    const setClause = [];
    const params = [id];
    let paramIndex = 2;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        setClause.push(`${key} = $${paramIndex++}`);
        params.push(value);
      }
    }

    if (setClause.length === 0) return null;

    setClause.push('updated_at = CURRENT_TIMESTAMP');

    const result = await db.query(
      `UPDATE accessibility_locations SET ${setClause.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  },

  async updateStats(id, { verified, verification_count, dispute_count, average_rating }) {
    const updates = [];
    const params = [id];
    let paramIndex = 2;

    if (verified !== undefined) {
      updates.push(`verified = $${paramIndex++}`);
      params.push(verified);
    }
    if (verification_count !== undefined) {
      updates.push(`verification_count = $${paramIndex++}`);
      params.push(verification_count);
    }
    if (dispute_count !== undefined) {
      updates.push(`dispute_count = $${paramIndex++}`);
      params.push(dispute_count);
    }
    if (average_rating !== undefined) {
      updates.push(`average_rating = $${paramIndex++}`);
      params.push(average_rating);
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const result = await db.query(
      `UPDATE accessibility_locations SET ${updates.join(', ')} WHERE id = $1 RETURNING *`,
      params
    );
    return result.rows[0];
  },

  async delete(id) {
    const result = await db.query(
      'DELETE FROM accessibility_locations WHERE id = $1 AND created_by IS NOT NULL RETURNING id',
      [id]
    );
    return result.rows[0];
  },
};

module.exports = Location;