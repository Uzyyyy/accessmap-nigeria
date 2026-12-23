# AccessMap Nigeria

A crowdsourced accessibility mapping web app for Lagos. Users find ramps, kerb cuts and accessible entrances on a map, report new ones, confirm or dispute reports, and rate locations. Admins moderate users, reports and locations. It works offline as an installable web app (PWA).

**Stack:** React, Vite, Tailwind CSS, React Router, Leaflet (frontend); Node.js, Express, PostgreSQL/PostGIS, JWT (backend).

## Run it locally

1. Install PostgreSQL 16 with PostGIS, then create a database named `accessmap_nigeria`.
2. Backend:

cd backend
cp .env.example .env # fill in the database details and a long random JWT_SECRET
npm install
<migration command, e.g. npm run migrate>
<seed command, e.g. npm run seed>
npm run dev # http://localhost:3000

3. Frontend (in a second terminal):

cd frontend
cp .env.example .env # VITE_API_URL=http://localhost:3000
npm install
npm run dev # http://localhost:5173


## Main features

- Interactive Lagos map with search, filters and place search
- Add new locations and reports (with photos)
- Community confirm/dispute voting and 1 to 5 ratings
- Admin dashboard: users, reports, locations
- Offline support: saved submissions sync when the connection returns

## Test accounts

Create your own at /register. To make an admin, register, then run:
`UPDATE users SET role='ADMIN' WHERE email='you@example.com';`
