# PROGRESS – feature/complete-project

Work to finish Smart Campus after the 2026-12-24 audit. Updated after every phase.
Older phase history: [docs/PROJECT_PROGRESS.md](docs/PROJECT_PROGRESS.md).

## Done

- **Phase 1: semester data leak fixed.** Teachers are now limited by course AND semester.
  - New helpers `teacherPairs`, `studentPairs`, `pairsFilter`, `teacherScope`, `withScope` in `backend/src/services/access.service.js`.
  - Used in: attendance list, course summary, student summary, student-view check, attendance sheet (`attendance.service.js`);
    exam list for teachers and students, result list and its CSV (`exam.service.js`); exam report, teacher and student dashboards
    (`report.service.js`, `report.controller.js`); course announcements need the teacher to teach the course this semester (`announcement.service.js`).
  - Also fixed: the exam report's `department` filter used to replace the teacher's limit.
  - Test: `backend/tests/semesterScope.test.js` (13 tests; 11 of them fail on the old code).

- **Phase 2: security.** Failed-login limit per account (5 per 15 min) on top of per IP (10 per 15 min).
  - `createAccountLoginLimiter` in `backend/src/middleware/rateLimiters.js`, wired in `routes/auth.routes.js`.
    Key = SHA-256 of the trimmed, lowercased email, whether or not the account exists, so the reply never reveals
    if an email is registered. Counters expire by themselves (memory store, fixed window).
  - `createApp({ apiLimiter, accountLoginLimiter })` options so tests can switch on the general API limiter (still off by default in tests, always on otherwise).
  - Test: `backend/tests/rateLimits.test.js` (9 tests: lock, IP/case bypass, no email enumeration, expiry, success not counted, IP limit, general API limit).

- **Phase 3: safe public demo.**
  - Separate passwords: `SEED_DEMO_PASSWORD` (teachers, students) and `SEED_ADMIN_PASSWORD` (admin), both from env;
    they must differ. Defaults are refused for any non-localhost database (`backend/src/seeds/demoGuards.js`).
  - Fictional data only: real people's names replaced, emails on the reserved `smartcampus.example` domain (`demoData.js`, API docs, Postman).
  - `npm run demo:reset` (`src/seeds/demoReset.js`) only runs on a database with the demo marker written by `npm run seed`.
    `npm run seed` refuses a database that has users but no marker. Neither prints passwords.
  - Login page shows the demo teacher/student hint only in dev or when `VITE_DEMO_PASSWORD` is set; never the admin password.
  - Test: `backend/tests/demoSeed.test.js` (25 tests, including a full seed and a reset on a real in-memory database).

- **Phase 4: browser test.** Chrome (Playwright) against a throwaway in-memory MongoDB: 66 page visits (3 roles × desktop/mobile)
  and 28 main-task steps, all passing. Results and a hand checklist: `docs/BROWSER_TEST.md`.
  - Fixed: marks could be entered before the exam date (`exam.service.js`, `EnterMarks.jsx`, new test in `exams.test.js`).
  - Fixed: table pages were wider than phone screens (`DataTable.jsx`, `EnterMarks.jsx`).

- **Phase 5: launch preparation.**
  - `render.yaml`: `npm ci --omit=dev`, explicit `COOKIE_SAMESITE=none`, `API_RATE_LIMIT`. Verified locally: production-only install starts
    in production mode, CORS allows only `CLIENT_URL` with credentials, refresh cookie is `HttpOnly; Secure; SameSite=None; Path=/api/v1/auth`.
  - `vercel.json` SPA rewrite checked with a Vercel-style server: 12 direct URLs return 200, refresh keeps users on deep pages
    (`frontend/tests/deployConfig.test.js` guards the config).
  - "The server is waking up…" banner with automatic checks and *Retry now*; session restore waits for the server instead of logging out
    (`ServerWakeBanner.jsx`, `services/api.js`, `AuthContext.jsx`, `frontend/tests/ServerWake.test.jsx`). Verified in Chrome by stopping and restarting the API.
  - `API_RATE_LIMIT` env (default 1000 / 15 min / IP).
  - `.github/workflows/ci.yml` (backend tests; frontend tests + build), `LICENSE` (MIT), README / DEPLOYMENT / SECURITY updated,
    screenshots retaken with fictional data.

## Pending (needs you – I stop here and ask)

- Create the GitHub repository and push `feature/complete-project`; open a pull request and merge.
- MongoDB Atlas, Render and Vercel accounts and deployment; seeding the live demo database.
- After deployment: replace "Coming soon" with the live link; run the production checklist in `docs/DEPLOYMENT.md`.

## Next

Push to GitHub (waiting for approval).

## Known limitations

- Rate-limit counters are in memory: they reset when the server restarts and are not shared between several server instances (fine for one Render instance).
- The per-account limit lets someone lock a known account for 15 minutes by failing on purpose. This is the usual trade-off; it unlocks by itself.
- General API limit is 1000 requests / 15 min per IP. Users behind one shared campus IP could hit it (seen in the browser test). Phase 5 makes it configurable.
- Course announcements have no semester field. Feeds show course announcements to everyone ever enrolled in / assigned to the course.
