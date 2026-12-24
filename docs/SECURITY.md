# Security Review

Reviewed on 2026-12-04 against the requirements in the project brief. Each control lists where it is implemented and how it was verified.

## Authentication

| Control | Implementation | Verified by |
|---|---|---|
| bcrypt password hashing (cost 12), never plain text | `models/User.js` pre-save hook (bcryptjs) | `auth.test.js` "never stores plain-text passwords" |
| Password policy (8–72 chars, upper, lower, digit; 72 = bcrypt input limit) | `validators/common.js` + frontend `validators/schemas.js` | `auth.test.js`, `people.test.js`, `StudentForm.test.jsx` |
| Short-lived access token (15 min, HS256 pinned) | `services/auth.service.js`, `middleware/auth.js` | `auth.test.js` |
| Refresh token in **HttpOnly, signed** cookie scoped to `/api/v1/auth`; `Secure` in production | `controllers/auth.controller.js` | `auth.test.js` (HttpOnly asserted), live E2E |
| Refresh-token **rotation** with SHA-256 hashes stored server-side; **reuse detection revokes all sessions** | `auth.service.refresh` (atomic `findOneAndUpdate`) | `auth.test.js` "rotates refresh tokens and detects reuse" |
| Access token kept in memory only (not `localStorage`) | `frontend/src/services/api.js` | code review (grep: no `localStorage`) |
| Generic login error + equal-time response for unknown emails (no enumeration) | dummy bcrypt comparison in `auth.service.login` | `auth.test.js`; measured live: ~0.5 s for known and unknown emails |
| Failed-login limits: 10 / 15 min per IP **and** 5 / 15 min per account (keyed by the hashed email, identical for unknown emails, so no account enumeration; expires by itself) + general API limit (`API_RATE_LIMIT`, default 1000 / 15 min / IP) | `middleware/rateLimiters.js` | `auth.test.js` "returns 429", `rateLimits.test.js` (9 tests) |
| Logout revokes the refresh session | `auth.service.logout` | `auth.test.js` |
| Password change revokes all sessions and invalidates older access tokens | `passwordChangedAt` check in `middleware/auth.js` | `auth.test.js` |
| Deactivation / archiving takes effect immediately (account re-checked on every request) | `middleware/auth.js` | `auth.test.js`, `people.test.js` |
| No public registration; only admins create teacher/student accounts; admins provisioned via `npm run seed:admin` | routes, `seeds/createAdmin.js` | `auth.test.js` "no public registration endpoint" |

## Authorization

- Role checks on every route (`authorize(...)`), enforced on the backend; frontend guards are only UX.
- Ownership/assignment checks in services: teachers can only act on the **course + semester pairs** they are assigned to (`teacherScope` / `pairsFilter` in `access.service.js`), for reads, writes, summaries, reports, dashboards and CSV exports – the same course taught by another teacher in another semester stays hidden (`semesterScope.test.js`, 13 tests); students only see exams of semesters they are enrolled in; students are always scoped to their own profile – query parameters for other students are ignored; notifications are filtered by owner in the query itself; announcements can only be edited by their author or an admin.
- Results are invisible to students until published; published results change only via the audited correction workflow (teacher request → admin approval).
- Verified by `authorization.test.js` (20 forbidden-access cases), plus the attendance, exam, communication and E2E tests.

## Input handling

| Risk | Mitigation |
|---|---|
| NoSQL operator injection | Zod schemas require primitive types; `.strict()` rejects unknown keys (blocks mass assignment such as `role`); `$`/`.` keys stripped from bodies; Express 5 "simple" query parser cannot build nested objects. Tested: `{ "email": { "$ne": null } }` → 400. |
| Regex DoS / injection in search | `escapeRegex` + 100-char limit (`utils/pagination.js`). Tested. |
| Invalid ObjectIds | Validated before queries → 400. Tested. |
| CSV/formula injection in exports | Cells starting with `= + - @` are prefixed (`utils/csv.js`). |
| XSS | React escapes output; no `dangerouslySetInnerHTML`; announcement bodies rendered as text. |
| Large payloads | JSON/form bodies limited to 200 kB. |
| Open redirects | Post-login redirect only to paths under the user's own area; notification links are mapped to in-app routes. |

## Transport, headers and CSRF

- `helmet()` security headers on the API; `x-powered-by` disabled. Vercel config adds `nosniff`, `X-Frame-Options: DENY` and a referrer policy.
- CORS allow-list from `CLIENT_URL` with credentials; unknown origins receive no CORS headers (verified live).
- CSRF: only `/auth/refresh` and `/auth/logout` are cookie-authenticated. They require the custom `X-Requested-With` header (forces a CORS preflight that only allowed origins pass) **and** an allow-listed `Origin` when present. All other endpoints use Bearer tokens, which browsers never attach automatically. Tested in `auth.test.js`.
- Cookie `SameSite` is `None; Secure` for the cross-site Vercel→Render topology, or `Lax` with the same-origin proxy (see `DEPLOYMENT.md`).

## Error handling and secrets

- Central error handler maps validation, cast and duplicate-key errors to 400/409 and hides internal messages and stack traces in production.
- Environment validated with Zod at startup; the process exits with a clear message if secrets are missing, too short, or if access and refresh secrets are identical (verified).
- `.env` files are git-ignored; only `.env.example` files with empty values are committed. Development seed credentials are printed only by the dev seed, which refuses to run in production.
- `npm audit --omit=dev`: **0 vulnerabilities** in backend and frontend.

## Demo data safety

- `npm run seed` / `npm run demo:reset` take `SEED_DEMO_PASSWORD` (teachers, students) and a different `SEED_ADMIN_PASSWORD` from the environment; built-in defaults work only for a localhost database, and remote databases are refused with missing or default passwords (`seeds/demoGuards.js`).
- `demo:reset` only runs on a database carrying the demo marker; `seed` refuses an unmarked database that already has users. Neither prints passwords. All demo data is fictional (reserved `smartcampus.example` domain).
- Verified by `demoSeed.test.js` (25 tests, including a full seed and reset on a real database).

## Auditing

Administrative actions (account creation/updates/archival/status, department/course/semester changes, assignments, enrollments, attendance corrections, exam changes, result publication and corrections, announcements, settings) are written to `auditLogs` with actor, entity and details, visible to admins under Settings → Audit log. Attendance and result records also carry their own correction history.

## Known limitations / recommendations

1. **Safari and third-party cookies**: with separate Vercel and Render domains Safari drops the refresh cookie, forcing re-login on reload. Use the documented Vercel proxy for a first-party cookie.
2. **Atlas network access**: Render's free tier has no static IP, so `0.0.0.0/0` may be needed; prefer a plan with static outbound IPs.
3. Rate limits use the in-memory store (per instance). With several API instances, switch to a shared store (e.g. Redis).
4. ~~Teachers could view other semesters of a course they once taught~~ – fixed on 2026-12-24 (course + semester scope). Course announcements still have no semester field, so feeds show them to everyone ever enrolled in or assigned to the course.
5. Swagger UI is public (documentation only, no data). Disable or protect it if the API surface should not be advertised.
6. No email-based password reset; admins reset accounts. Multi-factor authentication is a recommended future enhancement for admin accounts.
