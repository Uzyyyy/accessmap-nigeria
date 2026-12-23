# AccessMap Nigeria - Agent Instructions

## Project Overview
Crowdsourced accessibility mapping Progressive Web App for Lagos, Nigeria. Final-year Software Engineering project.

## Tech Stack
- **Frontend**: React + Vite
- **Styling**: Tailwind CSS
- **Map**: Leaflet + React Leaflet
- **Backend**: Node.js + Express
- **Database**: PostgreSQL + PostGIS
- **Authentication**: JWT + bcrypt
- **API**: REST

## Core Features
- User registration and login
- Interactive accessibility map
- Accessibility locations
- Accessibility reports
- Community verification
- Ratings
- Admin dashboard
- PWA functionality
- Basic offline support

## Accessibility Types
- Ramp
- Kerb cut
- Accessible entrance

## Project Structure
- `backend/` - Backend API (Node.js/Express)
- `database/` - Database migrations and seeds
  - `migrations/` - SQL migration files
  - `seeds/` - Seed data scripts
- `docs/` - Documentation
  - `api/` - API documentation
  - `architecture/` - Architecture decisions
- `frontend/` - Frontend application (React/Vite)

## Project Rules
1. Keep architecture simple and suitable for a university project
2. Do not introduce unnecessary technologies
3. Do not build features outside agreed scope without asking
4. Keep frontend, backend and database responsibilities separate
5. Use environment variables for secrets
6. Never hard-code passwords, API keys or database credentials
7. Use PostgreSQL/PostGIS for geographic data
8. Use proper validation and error handling
9. Write readable code for viva explanation
10. Do not rewrite unrelated files when implementing a feature
11. Explain reason before major architectural changes
12. Test changes before declaring complete
13. Prefer small, incremental changes
14. Keep project documented
15. Do not use fake production credentials or secrets

## Development Order (Phases)
1. Database setup
2. Authentication
3. Backend API
4. Validation
5. React frontend
6. Interactive map
7. Accessibility reporting
8. Community verification
9. Ratings
10. Admin dashboard
11. PWA and offline support
12. Testing and deployment

## Workflow for Every Task
- Explain what you are about to change
- Make only necessary changes
- Run appropriate tests
- Report what was changed
- Report any errors
- Do not move to next phase unless asked