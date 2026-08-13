# TrendWear Apparel — Integrated S&OP System (P2)

An integrated Sales & Operations Planning (S&OP) Decision-Support Platform for TrendWear Apparel, synchronizing demand forecasting, business demand review, production, procurement, inventory, logistics, markdown recommendations, and multi-functional collaboration.

---

## Technical Stack

- **Frontend**: React (JavaScript), Normal CSS, Axios
- **Backend**: Node.js, Express (JavaScript)
- **Database**: Supabase PostgreSQL (`database/schema.sql`)
- **Optimization / Intelligence Contracts**:
  - **Model 1**: XGBoost Regressor (Demand Forecasting)
  - **Model 2**: MILP (Mixed Integer Linear Programming) using PuLP + HiGHS (Supply Chain Optimization)
  - **Markdown Engine**: Rule + Scenario Evaluation Engine
- **Authentication**: Simple demo frontend login (`admin` / `admin123`)

---

## Project Structure

```
TrendWear-P2/
├── P2_REFERENCE.md              # Master technical specification & business logic
├── AGENTS.md                    # Agent guidelines and architectural rules
├── CLAUDE.md                    # Claude directives and execution commands
├── IMPLEMENTATION_PLAN.md       # Roadmap and execution status
├── README.md                    # Project overview & running instructions
├── .gitignore                   # Workspace ignore rules
│
├── frontend/                    # React frontend application
│   ├── src/
│   │   ├── components/          # Layout & Navigation
│   │   ├── pages/               # 16 S&OP module views
│   │   ├── services/            # Axios API client
│   │   ├── App.jsx              # Main App & Router container
│   │   ├── index.css            # Base design system CSS
│   │   └── App.css              # Page & Layout styles
│   ├── package.json
│   └── vite.config.js
│
├── backend/                     # Express API backend
│   ├── src/
│   │   ├── controllers/         # S&OP module controllers
│   │   ├── routes/              # Express API routes
│   │   ├── config/              # Server configuration
│   │   ├── middleware/          # Error handling & middleware
│   │   ├── app.js               # Express application initialization
│   │   └── server.js            # Server launcher
│   ├── package.json
│   └── .env.example
│
├── model1/                      # Model 1 (XGBoost) integration interfaces & docs
├── model2/                      # Model 2 (MILP PuLP/HiGHS) integration interfaces & docs
├── database/                    # Supabase PostgreSQL schema
│   └── schema.sql
├── data/                        # CSV datasets storage
│   ├── model1/
│   └── model2/
└── outputs/                     # Generated plan CSV/JSON artifacts
```

---

## How to Run

### Backend Setup & Execution
```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Start Express backend (runs on http://localhost:5000)
npm start
```

Verify backend health:
```bash
curl http://localhost:5000/api/health
```

### Frontend Setup & Execution
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start Vite dev server (runs on http://localhost:5173)
npm run dev
```

### Demo Login Credentials
- **Username**: `admin`
- **Password**: `admin123`

---

## Architecture Flow

```
Historical Data → Model 1 (XGBoost) → Demand Review → Consensus Demand → Model 2 (MILP) → S&OP Plan → Scenarios & Markdown → 5-Team S&OP Approval → Plan Lock
```
