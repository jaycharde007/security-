npm start
# PCCOE&R Campus Security Command Center

A web-based campus security operations portal for PCCOE&R with a 3D interactive login stage, operator and admin OTP authentication, QR/pass scanning, bike and car occupancy tracking, visitor pass generation, CSV log export, and `/api/*` state synchronization.

## Project Structure

- `index.html` — 3D canvas background, pointer-tilt login UI, gate & QR console, visitor pass generator, logs table, and 2-step admin panel
- `server.js` — Standalone Node.js HTTP server (serves `index.html` and routes `/api/*` endpoints)
- `package.json` — Node metadata and start scripts (`npm start` runs `node server.js`)
- `vercel.json` — Vercel rewrite rules for `/api/*` and static entry routing
- `api/` — Serverless/modular handlers (`_db.js`, auth/OTP, admin unlock, and state routes)

## Local Setup & Run

1. Install dependencies (if any are added to `package.json`):
   ```bash
   npm install
