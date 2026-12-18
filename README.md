# Accessible Learning — Endterm Project Stage II

Full-stack **React + Node.js/Express + PostgreSQL (Neon)** web application designed to support students with dyslexia through adjustable reading settings, an English word pronunciation helper (Free Dictionary API), JWT authentication with Role-Based Access Control (RBAC), and AI-powered text simplification (Transformers.js).

---

## Live Deployment Links

- **Live Frontend URL (Vercel):** https://accessible-learning-one.vercel.app
- **Live Backend API URL (Render):** https://accessible-learning.onrender.com
- **GitHub Repository:** https://github.com/gigac5803-design/accessible-learning
- **Defense Prep & Cheat Sheet:** [`DEFENSE_NOTES.md`](./DEFENSE_NOTES.md)

> **Render Free Tier Note:** If the backend has been idle for 15+ minutes, the first request may take ~30–50 seconds while Render wakes up. The frontend handles this with a loading message, request timeout (`fetchWithTimeout`), and a **Retry Connection** button.

---

## Key Features

- **PostgreSQL Persistence (`pg` + Neon):** Auto-initialized `users` and `resources` SQL tables with foreign-key linkage (`resources.created_by -> users.id`) and automatic demo seeding on startup.
- **JWT Authentication & Password Security:** Passwords hashed with `bcrypt` (10 salt rounds), signed JWT tokens (`expiresIn: "1h"`), and `authenticateToken` / `authorizeRole(...roles)` Express middleware.
- **Role-Based Access Control (RBAC):**
  - **Guest (Public):** View learning resources (`GET /api/items`), check server/DB health (`GET /api/status`), and look up words (`GET /api/dictionary/:word`).
  - **Student (`student`):** All guest features plus authenticated AI Text Simplification (`POST /api/ai/simplify`) and profile verification (`GET /api/auth/me`). Admin-only mutations return `403 Forbidden`.
  - **Admin (`admin`):** Full PostgreSQL CRUD management (`POST`, `PATCH`, `PUT`, `DELETE /api/items`) plus all Student features.
- **External Public API:** `GET /api/dictionary/:word` proxies Free Dictionary API, searches `phonetics` for the first non-empty pronunciation audio URL, and returns clean JSON.
- **AI Feature (Transformers.js):** `POST /api/ai/simplify` runs `Xenova/flan-t5-small` (`text2text-generation`) on the Node/Express backend to rewrite learning notes into short, easy-to-read language.

---

## Tech Stack

- **Frontend (Client):** React 19, Vite 8, CSS (deployed on Vercel)
- **Backend (Server):** Node.js, Express 5, `pg`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv` (deployed on Render)
- **Database:** Neon Managed PostgreSQL (`ssl: { rejectUnauthorized: false }` for cloud connections)
- **AI Engine:** `@huggingface/transformers` (`Xenova/flan-t5-small`)

---

## Demo Accounts for Defense

Seeded automatically on startup if the `users` table is empty (see `server/db.js`):

| Role | Username | Email | Password | Permissions |
| --- | --- | --- | --- | --- |
| **Admin** | `admin` | `admin@test.com` | `Admin123!` | Full CRUD (`POST`, `PATCH`, `PUT`, `DELETE /api/items`) + AI Simplify |
| **Student** | `student` | `student@test.com` | `Student123!` | Browse resources + Dictionary + AI Simplify (`403` on resource mutations) |

---

## Environment Variables

Create local `.env` files from the provided `.env.example` templates. **Never commit real `.env` files or secrets to Git.**

### Frontend / Client (`.env` in project root — see `.env.example`)
| Variable | Required | Description | Example Placeholder |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes (Production) | Base URL of the Express backend without trailing slash (defaults to `http://localhost:5000` locally) | `https://accessible-learning.onrender.com` |

### Backend / Server (`server/.env` — see `server/.env.example`)
| Variable | Required | Description | Example Placeholder |
| --- | --- | --- | --- |
| `PORT` | No | Port for Express server (defaults to `5000`) | `5000` |
| `DATABASE_URL` | Yes | PostgreSQL connection string (Neon / Render / local PostgreSQL) | `postgresql://<user>:<password>@<host>/<db>?sslmode=require` |
| `JWT_SECRET` | Yes | Secret key used to sign and verify JWT tokens (required at startup; no hardcoded fallback) | `<strong_random_secret_key>` |
| `DB_SSL` | No | Optional override (`true` or `false`); SSL is enabled automatically for non-local `DATABASE_URL` | `true` |
| `HF_TOKEN` | No | Optional Hugging Face token (only required if loading gated models) | `<optional_hf_token>` |

---

## Local Installation & Run Commands

### 1. Clone the repository
```bash
git clone https://github.com/gigac5803-design/accessible-learning.git
cd accessible-learning
```

### 2. Install dependencies (Client & Server)
```bash
# Install frontend (React + Vite) dependencies
npm install

# Install backend (Express + PostgreSQL + Auth) dependencies
cd server
npm install
cd ..
```

### 3. Configure environment variables
- Copy `.env.example` to `.env` (for Vite client).
- Copy `server/.env.example` to `server/.env` and set your PostgreSQL `DATABASE_URL` and a strong `JWT_SECRET`.

### 4. Start Server and Client (2 terminals)

**Terminal 1 — Backend Server (port 5000):**
```bash
cd server
npm start
```
*(Or `node server.js`. Tables `users` and `resources` and demo accounts are created automatically on startup.)*

**Terminal 2 — Frontend Client (port 5173):**
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 5. Run Tests, Lint & Build
```bash
# Backend automated end-to-end API test suite
cd server
npm test

# Frontend lint & production build
cd ..
npm run lint
npm run build
```

---

## API Routes Reference

| Method | Path | Auth / Role Required | Description | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/status` | Public | Server & PostgreSQL connectivity health check | `200`, `503` |
| `POST` | `/api/auth/register` | Public | Register a new `student` account (`bcrypt` hash + 1h JWT) | `201`, `400`, `409`, `500` |
| `POST` | `/api/auth/login` | Public | Verify email/password with `bcrypt.compare` and issue 1h JWT | `200`, `400`, `401`, `500` |
| `GET` | `/api/auth/me` | JWT (`student`, `admin`) | Return currently authenticated user profile from PostgreSQL | `200`, `401`, `404`, `500` |
| `GET` | `/api/items` | Public | List all learning resources from PostgreSQL (`resources` joined with `users`) | `200`, `500` |
| `GET` | `/api/items/:id` | Public | Fetch a single learning resource by positive integer ID | `200`, `400`, `404`, `500` |
| `POST` | `/api/items` | JWT (`admin`) | Create a new learning resource (`created_by` populated from JWT `userId`) | `201`, `400`, `401`, `403`, `500` |
| `PATCH` | `/api/items/:id` | JWT (`admin`) | Partially update a learning resource in PostgreSQL | `200`, `400`, `401`, `403`, `404`, `500` |
| `PUT` | `/api/items/:id` | JWT (`admin`) | Update a learning resource in PostgreSQL | `200`, `400`, `401`, `403`, `404`, `500` |
| `DELETE` | `/api/items/:id` | JWT (`admin`) | Delete a learning resource from PostgreSQL | `204`, `400`, `401`, `403`, `404`, `500` |
| `GET` | `/api/dictionary/:word` | Public | Proxy Free Dictionary API and return definition + first non-empty pronunciation audio URL | `200`, `400`, `404`, `502` |
| `POST` | `/api/ai/simplify` | JWT (`student`, `admin`) | Rewrite card text into easy-to-read language using Transformers.js (`Xenova/flan-t5-small`) | `200`, `400`, `401`, `403`, `500`, `502` |

---

## Documented Test Results (Expected vs. Actual)

Verified using the automated test suite (`server/test-api.js`) executed directly against live **Neon PostgreSQL** (`Test Mode: PostgreSQL (live DATABASE_URL)`, **16/16 passed**). See [`TEST_REPORT.md`](./TEST_REPORT.md) for full run metadata.

| # | Test Case | Endpoint / Action | Expected Result | Actual Result |
| --- | --- | --- | --- | --- |
| **1** | **New User Registration** | `POST /api/auth/register` with valid `username`, `email`, `password` (`Password123!`) | `201 Created`; password hashed with `bcrypt`, default `role: "student"`, JWT returned, `password_hash` omitted | **PASS** — `HTTP 201, role="student", JWT issued` |
| **2** | **Valid Login & JWT Issuance** | `POST /api/auth/login` with seeded `admin@test.com` / `Admin123!` and `student@test.com` / `Student123!` | `200 OK` with signed JWT (`expiresIn: "1h"`) and matching role (`admin` / `student`) | **PASS** — Admin: `HTTP 200, role="admin"`; Student: `HTTP 200, role="student"` |
| **3** | **Login with Wrong Password** | `POST /api/auth/login` with `admin@test.com` and `WrongPassword999` | `401 Unauthorized` with invalid credentials message | **PASS** — `HTTP 401, error="Invalid email or password."` |
| **4a** | **Protected Route Without Token** | `POST /api/ai/simplify` with no `Authorization` header | `401 Unauthorized` rejecting unauthenticated request | **PASS** — `HTTP 401, error="Authentication required. Provide a valid Bearer token."` |
| **4b** | **Protected Route With Invalid Token** | `POST /api/ai/simplify` with `Authorization: Bearer invalid.jwt.token` | `401 Unauthorized` rejecting malformed/invalid JWT | **PASS** — `HTTP 401, error="Invalid authentication token."` |
| **5a** | **Protected Action Under `admin` Role** | `POST /api/items`, `PATCH /api/items/:id`, `DELETE /api/items/:id` with valid Admin JWT | `201 Created`, `200 OK`, and `204 No Content` modifying PostgreSQL records | **PASS** — Admin created (`201`), updated (`200`), and deleted (`204`) resource in Neon PostgreSQL |
| **5b** | **RBAC Enforcement (`student` Blocked on Admin Route)** | `POST /api/items` with valid Student JWT | `403 Forbidden` denying non-admin role | **PASS** — `HTTP 403, error="Forbidden. Requires one of the following roles: admin."` |
| **5c** | **Authenticated AI Action (`student` Allowed)** | `POST /api/ai/simplify` with valid Student JWT and description | `200 OK` returning simplified text | **PASS** — `HTTP 200, simplifiedText="Use bigger text and clear spacing so reading feels easier."` |
| **6a** | **Validation Error 1: Short Password** | `POST /api/auth/register` with `password: "123"` (< 6 chars) | `400 Bad Request` | **PASS** — `HTTP 400, error="Password must be at least 6 characters long."` |
| **6b** | **Validation Error 2: Duplicate Email** | `POST /api/auth/register` reusing an already registered email | `409 Conflict` | **PASS** — `HTTP 409, error="Email is already registered."` |
| **6c** | **Validation Error 3: Empty AI Description** | `POST /api/ai/simplify` with valid JWT and `description: "   "` | `400 Bad Request` | **PASS** — `HTTP 400, error="Description text is required for AI simplification."` |
| **6d** | **Validation Error 4: Invalid / Missing ID & Empty Title** | `GET /api/items/abc`, `GET /api/items/999999`, `POST /api/items` with `title: ""` | `400` for non-numeric ID, `404` for nonexistent ID, `400` for blank title | **PASS** — `HTTP 400 ("Invalid resource ID.")`, `HTTP 404 ("Item not found")`, `HTTP 400` on blank title |
| **7** | **Full SQL Database CRUD Flow** | Admin JWT: `POST /api/items` -> `GET /api/items/:id` -> `PATCH /api/items/:id` -> `DELETE /api/items/:id` -> `GET /api/items/:id` | Full persistence lifecycle (`201 -> 200 -> 200 -> 204 -> 404`) in Neon PostgreSQL | **PASS** — `POST 201 (id=4) -> GET 200 -> PATCH 200 -> DELETE 204 -> GET 404` |
| **8** | **External API & AI Failure Handling** | Upstream Dictionary API `503` outage; AI model runtime failure | `502 Bad Gateway` for Dictionary outage; `500 Internal Server Error` for AI failure | **PASS** — Dictionary: `HTTP 502 ("Dictionary service is temporarily unavailable.")`; AI: `HTTP 500 ("Failed to run AI simplification.")` |

---

## Cloud Deployment Summary (Neon + Render + Vercel)

1. **Neon PostgreSQL:** Provisioned managed PostgreSQL database; connection string configured as `DATABASE_URL` in Render. `server/db.js` enables SSL automatically and runs `CREATE TABLE IF NOT EXISTS` + demo seeding on boot.
2. **Render Backend (`https://accessible-learning.onrender.com`):** Web Service rooted at `server/`, build command `npm install`, start command `npm start`, with `DATABASE_URL` and `JWT_SECRET` set in Render Environment Variables.
3. **Vercel Frontend (`https://accessible-learning-one.vercel.app`):** Vite project rooted at `./`, build command `npm run build`, output directory `dist`, with `VITE_API_URL=https://accessible-learning.onrender.com`.
