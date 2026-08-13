# CLAUDE.md — Claude Assistant Directives & Commands

## Project Tech Stack
- **Frontend**: React (JavaScript, Vite), Normal CSS, Axios
- **Backend**: Node.js, Express (JavaScript)
- **Database**: Supabase PostgreSQL (`database/schema.sql`)
- **Demo Auth**: Hardcoded demo credentials (`admin` / `admin123`)

## Common Commands

### Backend
```bash
cd backend
npm install       # Install dependencies
npm start         # Start Express server (default port 5000)
npm run dev       # Start server in watch mode with nodemon
```

### Frontend
```bash
cd frontend
npm install       # Install dependencies
npm run dev       # Start Vite dev server (default port 5173)
npm run build     # Build production assets
```

## Architectural Guidelines
1. **P2_REFERENCE.md** is the absolute source of truth.
2. Maintain clean separation between frontend, Express backend, Model 1 contract, Model 2 contract, and Supabase PostgreSQL schema.
3. Model 1 (XGBoost) and Model 2 (MILP) are built externally. Provide integration points only.
4. Do NOT use TypeScript, Tailwind CSS, Bootstrap, Material UI, JWT, or Supabase Auth.
