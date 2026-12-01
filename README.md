# Accessible Learning — Endterm Project Stage II

Full-stack **React + Node.js/Express + PostgreSQL** web application designed to support students with dyslexia through customizable reading settings, an English word pronunciation helper (Free Dictionary API), JWT authentication with Role-Based Access Control (RBAC), and AI-powered text simplification (Transformers.js).

---

## Key Features

- **PostgreSQL Persistence (`pg`):** Auto-initialized `users` and `resources` SQL tables with foreign-key relationships (`resources.created_by -> users.id`) and automatic demo seeding on startup.
- **Authentication & Security:** Password hashing with `bcrypt` (10 salt rounds), JWT access tokens (`expiresIn: "1h"`), `authenticateToken` and `authorizeRole(...roles)` Express middleware.
- **Role-Based Access Control (RBAC):**
  - **Public / Guest:** View learning resources (`GET /api/items`), check server/DB status, and look up words (`GET /api/dictionary/:word`).
  - **Student (`student`):** All public features plus authenticated AI Text Simplification (`POST /api/ai/simplify`).
  - **Admin (`admin`):** Full CRUD management of PostgreSQL learning resources (`POST`, `PATCH`/`PUT`, `DELETE /api/items`) plus all Student features.
- **External Public API:** `GET /api/dictionary/:word` proxies Free Dictionary API, extracts non-empty audio URLs and phonetics, and returns clean JSON.
- **AI Feature (Transformers.js):** `POST /api/ai/simplify` runs `Xenova/flan-t5-small` (`text2text-generation`) on the backend to rewrite study notes into short, easy-to-read language.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, CSS
- **Backend:** Node.js, Express 5, `pg`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Database:** PostgreSQL (local or Neon / Render managed PostgreSQL)
- **AI Engine:** `@huggingface/transformers` (`Xenova/flan-t5-small`)

---

## Demo Accounts (Seeded Automatically)

When the server starts against an empty `users` table, it automatically seeds two test accounts and three sample learning resources:

| Role | Username | Email | Password | Permissions |
| --- | --- | --- | --- | --- |
| **Admin** | `admin` | `admin@test.com` | `Admin123!` | Full CRUD (`POST`/`PATCH`/`PUT`/`DELETE /api/items`) + AI Simplify |
| **Student** | `student` | `student@test.com` | `Student123!` | Read resources + Dictionary + AI Simplify (`403` on resource mutations) |

---

## Environment Variables

Copy the example files and fill in your values. **Never commit `.env` files.**

### Backend (`server/.env`) — see `server/.env.example`
```env
PORT=5000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/accessible_learning
JWT_SECRET=replace_with_a_strong_random_secret_key
# Optional: set DB_SSL=false for local Postgres without SSL, or DB_SSL=true to force SSL
# DB_SSL=true
# Optional: only required if using gated Hugging Face models
HF_TOKEN=your_huggingface_token_here
```

### Frontend (`.env` in project root) — see `.env.example`
```env
VITE_API_URL=http://localhost:5000
```

---

## Local Installation & Run Commands

### 1. Install dependencies
```bash
# Root (React frontend)
npm install

# Server (Express backend)
cd server
npm install
cd ..
```

### 2. Configure environment files
- Create `server/.env` from `server/.env.example` and provide a valid PostgreSQL `DATABASE_URL` and `JWT_SECRET`.
- Create `.env` in the project root from `.env.example` (defaults to `http://localhost:5000` if omitted).

### 3. Start Backend & Frontend (2 terminals)

**Terminal 1 — Backend (port 5000):**
```bash
cd server
npm start
```
The server automatically creates the `users` and `resources` tables and seeds demo accounts/resources on startup.

**Terminal 2 — Frontend (port 5173):**
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 4. Run Automated API Tests & Frontend Build
```bash
# Backend automated API test suite
cd server
npm test

# Frontend lint & production build
cd ..
npm run lint
npm run build
```
See [`TEST_REPORT.md`](./TEST_REPORT.md) for the complete Expected vs. Actual verification report.

---

## Complete API Routes Reference

| Method | Endpoint | Access / Role | Description | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/status` | Public | Server and PostgreSQL health check | `200`, `503` |
| `POST` | `/api/auth/register` | Public | Register a new `student` user (bcrypt hash + JWT) | `201`, `400`, `409`, `500` |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue 1-hour JWT | `200`, `400`, `401`, `500` |
| `GET` | `/api/auth/me` | Authenticated (`student`, `admin`) | Fetch current authenticated user profile | `200`, `401`, `404` |
| `GET` | `/api/items` | Public | List all learning resources from PostgreSQL | `200`, `500` |
| `GET` | `/api/items/:id` | Public | Get a single learning resource by numeric ID | `200`, `400`, `404`, `500` |
| `POST` | `/api/items` | Authenticated (`admin`) | Create a new learning resource (`created_by` set from JWT) | `201`, `400`, `401`, `403`, `500` |
| `PATCH` | `/api/items/:id` | Authenticated (`admin`) | Partially update an existing learning resource | `200`, `400`, `401`, `403`, `404`, `500` |
| `PUT` | `/api/items/:id` | Authenticated (`admin`) | Update an existing learning resource | `200`, `400`, `401`, `403`, `404`, `500` |
| `DELETE` | `/api/items/:id` | Authenticated (`admin`) | Delete a learning resource from PostgreSQL | `204`, `400`, `401`, `403`, `404`, `500` |
| `GET` | `/api/dictionary/:word` | Public | Proxy Free Dictionary API with non-empty audio URL lookup | `200`, `400`, `404`, `502` |
| `POST` | `/api/ai/simplify` | Authenticated (`student`, `admin`) | Simplify card text with Transformers.js (`Xenova/flan-t5-small`) | `200`, `400`, `401`, `403`, `500`, `502` |

---

## Cloud Deployment Guide (Neon + Render + Vercel)

### Step 1: PostgreSQL Database on Neon
1. Create a free project at [neon.tech](https://neon.tech).
2. Copy the PostgreSQL connection string (`postgres://USER:PASSWORD@HOST/neondb?sslmode=require`).
3. `server/db.js` automatically enables SSL (`{ rejectUnauthorized: false }`) for non-local `DATABASE_URL` values and creates the `users` and `resources` tables on first boot.

### Step 2: Backend API on Render
1. Push this repository to GitHub (confirm `.env` and `node_modules` are not committed).
2. On [render.com](https://render.com), click **New + -> Web Service** and connect your repository.
3. Configure service settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add Environment Variables in Render:
   - `DATABASE_URL` = your Neon PostgreSQL connection string
   - `JWT_SECRET` = a strong random 32+ character string
   - `PORT` = `5000` (Render also injects `PORT` automatically)
5. Deploy and verify `https://<your-render-service>.onrender.com/api/status` returns `{"status":"ok","database":"connected"}`.

### Step 3: Frontend on Vercel
1. On [vercel.com](https://vercel.com), click **Add New -> Project** and import the same GitHub repository.
2. Keep the **Root Directory** as the repository root (`./`) with Framework Preset **Vite**.
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable in Vercel:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
4. Deploy and open the live Vercel URL to test Register, Login (`admin@test.com` / `student@test.com`), Dictionary lookup, PostgreSQL CRUD, and AI Simplification.
