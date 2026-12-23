const db = require('../config/database');

const migrations = [
  // Users table
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  )`,

  // Accessibility locations table (without PostGIS geom column)
  `CREATE TABLE IF NOT EXISTS accessibility_locations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    address VARCHAR(500),
    feature_type VARCHAR(50) NOT NULL CHECK (feature_type IN ('Ramp', 'Kerb cut', 'Accessible entrance')),
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    verified BOOLEAN DEFAULT FALSE,
    verification_count INTEGER DEFAULT 0,
    dispute_count INTEGER DEFAULT 0,
    average_rating DECIMAL(3, 2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  )`,

  // Reports table
  `CREATE TABLE IF NOT EXISTS reports (
    id SERIAL PRIMARY KEY,
    location_id INTEGER NOT NULL REFERENCES accessibility_locations(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_type VARCHAR(50) NOT NULL CHECK (report_type IN ('New Location', 'Update Location', 'Issue')),
    description TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'disputed', 'rejected')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  )`,

  // Verifications table
  `CREATE TABLE IF NOT EXISTS verifications (
    id SERIAL PRIMARY KEY,
    report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vote VARCHAR(10) NOT NULL CHECK (vote IN ('verify', 'dispute')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(report_id, user_id)
  )`,

  // Ratings table
  `CREATE TABLE IF NOT EXISTS ratings (
    id SERIAL PRIMARY KEY,
    location_id INTEGER NOT NULL REFERENCES accessibility_locations(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(location_id, user_id)
  )`,

  // Indexes
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_locations_feature_type ON accessibility_locations(feature_type)`,
  `CREATE INDEX IF NOT EXISTS idx_locations_lat_lng ON accessibility_locations(latitude, longitude)`,
  `CREATE INDEX IF NOT EXISTS idx_reports_location_id ON reports(location_id)`,
  `CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status)`,
  `CREATE INDEX IF NOT EXISTS idx_verifications_report_id ON verifications(report_id)`,
  `CREATE INDEX IF NOT EXISTS idx_ratings_location_id ON ratings(location_id)`,

  // Verified contributor columns (additive migration)
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified_contributor BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_contributor_at TIMESTAMP WITH TIME ZONE`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_by INTEGER REFERENCES users(id)`,

  // Location images table
  `CREATE TABLE IF NOT EXISTS location_images (
    id SERIAL PRIMARY KEY,
    location_id INTEGER NOT NULL REFERENCES accessibility_locations(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    filename VARCHAR(500) NOT NULL,
    alt_text VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_location_images_location_id ON location_images(location_id)`,

  // Category images table (one example photo per accessibility type)
  `CREATE TABLE IF NOT EXISTS category_images (
    feature_type VARCHAR(50) PRIMARY KEY CHECK (feature_type IN ('Ramp', 'Kerb cut', 'Accessible entrance')),
    filename VARCHAR(500) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  )`,

  // Offline idempotency columns (additive migration, nullable)
  `ALTER TABLE reports ADD COLUMN IF NOT EXISTS client_request_id UUID`,
  `ALTER TABLE accessibility_locations ADD COLUMN IF NOT EXISTS client_request_id UUID`,
  `ALTER TABLE location_images ADD COLUMN IF NOT EXISTS client_request_id UUID`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_user_client_request_id
     ON reports(user_id, client_request_id) WHERE client_request_id IS NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_locations_created_by_client_request_id
     ON accessibility_locations(created_by, client_request_id) WHERE client_request_id IS NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_location_images_user_client_request_id
     ON location_images(user_id, client_request_id) WHERE client_request_id IS NOT NULL`
];

async function runMigrations() {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    
    for (let i = 0; i < migrations.length; i++) {
      console.log(`Running migration ${i + 1}/${migrations.length}...`);
      await client.query(migrations[i]);
    }
    
    await client.query('COMMIT');
    console.log('All migrations completed successfully!');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    throw error;
  } finally {
    client.release();
    await db.pool.end();
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { runMigrations };