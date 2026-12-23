const db = require('../config/database');

const sampleLocations = [
  {
    name: 'University of Lagos - Main Gate Ramp',
    description: 'Accessible ramp at the main entrance of University of Lagos, Akoka',
    address: 'University of Lagos, Akoka, Yaba, Lagos',
    feature_type: 'Ramp',
    latitude: 6.5244,
    longitude: 3.3792,
  },
  {
    name: 'Murtala Muhammed International Airport - Accessible Entrance',
    description: 'Wheelchair accessible entrance at the domestic terminal',
    address: 'Murtala Muhammed Airport, Ikeja, Lagos',
    feature_type: 'Accessible entrance',
    latitude: 6.5774,
    longitude: 3.3211,
  },
  {
    name: 'Lagos University Teaching Hospital (LUTH) - Kerb Cut',
    description: 'Kerb cut at the main entrance for wheelchair access',
    address: 'Lagos University Teaching Hospital, Idi-Araba, Surulere, Lagos',
    feature_type: 'Kerb cut',
    latitude: 6.4932,
    longitude: 3.3601,
  },
  {
    name: 'National Stadium Lagos - Accessible Entrance',
    description: 'Ramped accessible entrance at the main stadium gate',
    address: 'National Stadium, Surulere, Lagos',
    feature_type: 'Accessible entrance',
    latitude: 6.4951,
    longitude: 3.3508,
  },
  {
    name: 'Ikeja City Mall - Ramp',
    description: 'Accessible ramp at the main entrance of Ikeja City Mall',
    address: 'Ikeja City Mall, Alausa, Ikeja, Lagos',
    feature_type: 'Ramp',
    latitude: 6.6018,
    longitude: 3.3515,
  },
  {
    name: 'Yaba College of Technology - Kerb Cut',
    description: 'Kerb cut at the main gate for wheelchair accessibility',
    address: 'Yaba College of Technology, Yaba, Lagos',
    feature_type: 'Kerb cut',
    latitude: 6.5087,
    longitude: 3.3821,
  },
  {
    name: 'Lekki Phase 1 - Accessible Entrance at Shopping Complex',
    description: 'Wheelchair accessible entrance at The Palms Shopping Mall',
    address: 'The Palms Shopping Mall, Lekki Phase 1, Lagos',
    feature_type: 'Accessible entrance',
    latitude: 6.4281,
    longitude: 3.5207,
  },
  {
    name: 'Ojuelegba Bus Terminal - Ramp',
    description: 'Accessible ramp at the newly renovated Ojuelegba terminal',
    address: 'Ojuelegba Bus Terminal, Surulere, Lagos',
    feature_type: 'Ramp',
    latitude: 6.5055,
    longitude: 3.3678,
  },
];

async function seedDatabase() {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Check if locations already exist
    const existing = await client.query('SELECT COUNT(*) FROM accessibility_locations');
    if (parseInt(existing.rows[0].count) > 0) {
      console.log('Database already seeded, skipping...');
      await client.query('COMMIT');
      return;
    }

    // Insert sample locations
    for (const loc of sampleLocations) {
      await client.query(
        `INSERT INTO accessibility_locations 
         (name, description, address, feature_type, latitude, longitude, verified, verification_count, average_rating)
         VALUES ($1, $2, $3, $4, $5, $6, true, 1, 4.5)`,
        [loc.name, loc.description, loc.address, loc.feature_type, loc.latitude, loc.longitude]
      );
    }

    await client.query('COMMIT');
    console.log(`Seeded ${sampleLocations.length} sample accessibility locations in Lagos!`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Seeding failed:', error);
    throw error;
  } finally {
    client.release();
    await db.pool.end();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { seedDatabase };