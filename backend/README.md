# AccessMap Nigeria - Backend API

Backend REST API for AccessMap Nigeria, a crowdsourced accessibility mapping Progressive Web App for Lagos, Nigeria.

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: PostgreSQL + PostGIS
- **Authentication**: JWT + bcryptjs
- **Validation**: express-validator

## Project Structure

```
src/
├── config/         # Configuration files
├── controllers/    # Request handlers
├── middleware/     # Custom middleware
├── models/         # Database models
├── routes/         # API route definitions
├── database/       # Migration and seed scripts
├── utils/          # Utility functions
└── index.js        # Application entry point
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user profile

### Locations
- `GET /api/locations` - List all accessibility locations (with filters)
- `GET /api/locations/:id` - Get location by ID
- `POST /api/locations` - Create new location (auth required)

### Reports
- `GET /api/reports` - List all reports (auth required)
- `GET /api/reports/:id` - Get report by ID (auth required)
- `POST /api/reports` - Create new report (auth required)
- `POST /api/reports/:id/verify` - Verify a report (auth required)
- `POST /api/reports/:id/dispute` - Dispute a report (auth required)

### Ratings
- `GET /api/locations/:id/ratings` - Get ratings for a location
- `POST /api/locations/:id/ratings` - Submit rating for a location (auth required)

### Admin (requires ADMIN role)
- `GET /api/admin/users` - List all users
- `GET /api/admin/reports` - List all reports with verification counts
- `PATCH /api/admin/reports/:id` - Update report status

## Setup Instructions

### Prerequisites
- Node.js 18+
- PostgreSQL 14+ with PostGIS extension

### Installation

1. Navigate to backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment file:
   ```bash
   cp .env.example .env
   ```

4. Update `.env` with your database credentials and JWT secret

5. Create the database:
   ```bash
   createdb accessmap_nigeria
   ```

6. Enable PostGIS extension:
   ```bash
   psql -d accessmap_nigeria -c "CREATE EXTENSION IF NOT EXISTS postgis;"
   ```

7. Run migrations:
   ```bash
   npm run migrate
   ```

8. Seed sample data:
   ```bash
   npm run seed
   ```

9. Start development server:
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:3000`

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| DB_HOST | PostgreSQL host | localhost |
| DB_PORT | PostgreSQL port | 5432 |
| DB_NAME | Database name | accessmap_nigeria |
| DB_USER | Database user | postgres |
| DB_PASSWORD | Database password | postgres |
| JWT_SECRET | JWT signing secret (min 32 chars) | - |
| JWT_EXPIRES_IN | Token expiration | 7d |
| PORT | Server port | 3000 |
| NODE_ENV | Environment | development |
| FRONTEND_URL | Frontend URL for CORS | http://localhost:5173 |

## Database Schema

### Users
- `id` (SERIAL PRIMARY KEY)
- `name` (VARCHAR)
- `email` (VARCHAR UNIQUE)
- `password_hash` (VARCHAR)
- `role` (VARCHAR: USER, ADMIN)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### Accessibility Locations
- `id` (SERIAL PRIMARY KEY)
- `name` (VARCHAR)
- `description` (TEXT)
- `address` (VARCHAR)
- `feature_type` (VARCHAR: Ramp, Kerb cut, Accessible entrance)
- `latitude` (DECIMAL)
- `longitude` (DECIMAL)
- `geom` (GEOGRAPHY POINT)
- `created_by` (INTEGER FK → users)
- `verified` (BOOLEAN)
- `verification_count` (INTEGER)
- `dispute_count` (INTEGER)
- `average_rating` (DECIMAL)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### Reports
- `id` (SERIAL PRIMARY KEY)
- `location_id` (INTEGER FK → locations)
- `user_id` (INTEGER FK → users)
- `report_type` (VARCHAR: New Location, Update Location, Issue)
- `description` (TEXT)
- `status` (VARCHAR: pending, verified, disputed, rejected)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### Verifications
- `id` (SERIAL PRIMARY KEY)
- `report_id` (INTEGER FK → reports)
- `user_id` (INTEGER FK → users)
- `vote` (VARCHAR: verify, dispute)
- `created_at` (TIMESTAMP)
- UNIQUE(report_id, user_id)

### Ratings
- `id` (SERIAL PRIMARY KEY)
- `location_id` (INTEGER FK → locations)
- `user_id` (INTEGER FK → users)
- `rating` (INTEGER: 1-5)
- `comment` (TEXT)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)
- UNIQUE(location_id, user_id)

## Authentication

Include JWT token in Authorization header:
```
Authorization: Bearer <token>
```

## Error Responses

All errors follow this format:
```json
{
  "success": false,
  "message": "Error description",
  "errors": [...] // Validation errors only
}
```

## Testing Endpoints

### Register
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name": "John Doe", "email": "john@example.com", "password": "SecurePass123"}'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "john@example.com", "password": "SecurePass123"}'
```

### Get Locations
```bash
curl http://localhost:3000/api/locations
```

### Create Location (requires auth)
```bash
curl -X POST http://localhost:3000/api/locations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name": "Test Ramp", "feature_type": "Ramp", "latitude": 6.5244, "longitude": 3.3792}'
```

## Scripts

- `npm run dev` - Start development server with nodemon
- `npm start` - Start production server
- `npm run migrate` - Run database migrations
- `npm run seed` - Seed sample Lagos locations

## License

ISC