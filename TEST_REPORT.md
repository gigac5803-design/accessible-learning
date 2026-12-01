# Test Report — Accessible Learning (Stage II)

**Date:** 2026-12-01  
**Automated Test Script:** `server/test-api.js` (`cd server && npm test`)  
**Database Mode:** `PostgreSQL (live DATABASE_URL)` — Neon Cloud PostgreSQL (`eu-central-1`)  
**Environment:** Node.js `v26.13.0`, Express 5, `pg`, `bcrypt` (10 salt rounds), `jsonwebtoken` (`1h` expiry)

> **Execution Note:** All 16 automated test cases were executed directly against the live Neon PostgreSQL instance configured in `server/.env`, verifying automatic schema initialization (`users` and `resources` tables), default demo account seeding, `bcrypt` hashing, JWT auth, RBAC enforcement, full SQL CRUD persistence, and external API / AI error handling.

---

## Test Summary

- **Total Cases Executed:** 16
- **Passed:** 16
- **Failed:** 0

---

## Expected vs. Actual Results

| ID | Category | Test Case & Request | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- |
| **T01** | Health | `GET /api/status` | `200 OK` with `{ status: "ok", database: "connected" }` | `HTTP 200, status="ok", database="connected"` | PASS |
| **T02** | Auth (Register) | `POST /api/auth/register` with valid `username`, `email`, `password` (>= 6 chars) | `201 Created`, password hashed via `bcrypt`, default `role: "student"`, JWT issued, no `password_hash` leaked | `HTTP 201, role="student", JWT issued` | PASS |
| **T03** | Validation (Auth) | `POST /api/auth/register` with already registered email | `409 Conflict` with duplicate email error message | `HTTP 409, error="Email is already registered."` | PASS |
| **T04** | Validation (Auth) | `POST /api/auth/register` with short password (`"123"`) | `400 Bad Request` rejecting password < 6 chars | `HTTP 400, error="Password must be at least 6 characters long."` | PASS |
| **T05** | Auth (Login) | `POST /api/auth/login` with seeded Admin (`admin@test.com` / `Admin123!`) | `200 OK` with signed JWT (`role: "admin"`) | `HTTP 200, user="admin@test.com", role="admin"` | PASS |
| **T06** | Auth (Login) | `POST /api/auth/login` with seeded Student (`student@test.com` / `Student123!`) | `200 OK` with signed JWT (`role: "student"`) | `HTTP 200, user="student@test.com", role="student"` | PASS |
| **T07** | Auth (Failure) | `POST /api/auth/login` with wrong password (`WrongPassword999`) | `401 Unauthorized` with generic invalid credentials error | `HTTP 401, error="Invalid email or password."` | PASS |
| **T08** | Route Protection | `POST /api/ai/simplify` with **no** `Authorization` header | `401 Unauthorized` rejecting unauthenticated access | `HTTP 401, error="Authentication required. Provide a valid Bearer token."` | PASS |
| **T09** | Route Protection | `POST /api/ai/simplify` with invalid JWT (`Bearer invalid.jwt.token`) | `401 Unauthorized` rejecting tampered/malformed token | `HTTP 401, error="Invalid authentication token."` | PASS |
| **T10** | Protected Action | `POST /api/ai/simplify` with valid Student JWT and valid `description` | `200 OK` returning `simplifiedText` and model metadata | `HTTP 200, simplifiedText="Use bigger text and clear spacing so reading feels easier."` | PASS |
| **T11** | RBAC (403) | `POST /api/items` with valid **Student** JWT (Admin-only route) | `403 Forbidden` denying non-admin role | `HTTP 403, error="Forbidden. Requires one of the following roles: admin."` | PASS |
| **T12** | Validation (AI) | `POST /api/ai/simplify` with valid JWT and blank `description: "   "` | `400 Bad Request` requiring description text | `HTTP 400, error="Description text is required for AI simplification."` | PASS |
| **T13** | Validation (CRUD) | `GET /api/items/abc` (invalid ID) and `GET /api/items/999999` (missing ID) | `400 Bad Request` for non-numeric ID; `404 Not Found` for nonexistent ID | `Invalid ID => HTTP 400 ("Invalid resource ID."); Missing ID => HTTP 404 ("Item not found")` | PASS |
| **T14** | Full SQL CRUD Flow | Admin JWT: `POST /api/items` (empty title -> `400`), `POST /api/items` (`201` with `created_by`), `GET /api/items/:id` (`200`), `PATCH /api/items/:id` (`200`), `DELETE /api/items/:id` (`204`), `GET /api/items/:id` (`404`) | Full lifecycle succeeds with PostgreSQL persistence & validation | `POST 400 (invalid) -> POST 201 (id=4) -> GET 200 -> PATCH 200 -> DELETE 204 -> GET 404` | PASS |
| **T15** | External API | `GET /api/dictionary/apple` where first `phonetics` item has empty `audio` | `200 OK` returning first non-empty `audioUrl` from `phonetics` array | `HTTP 200, audioUrl="https://api.dictionaryapi.dev/media/pronunciations/en/apple-uk.mp3"` | PASS |
| **T16** | External API & AI Failure | Upstream Dictionary API returns `503`; AI inference throws error | `502 Bad Gateway` for Dictionary outage; `500 Internal Server Error` for AI failure | `Dictionary outage => HTTP 502 ("Dictionary service is temporarily unavailable."); AI failure => HTTP 500 ("Failed to run AI simplification.")` | PASS |

---

## Reproducing Locally or Against Neon PostgreSQL

1. Set `DATABASE_URL` and `JWT_SECRET` in `server/.env`.
2. Run:
   ```bash
   cd server
   npm test
   ```
3. Verify all 16 assertions exit with code `0`.
