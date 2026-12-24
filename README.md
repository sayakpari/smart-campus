# SMART CAMPUS – University Management System

A full-stack MERN application that lets university **administrators**, **teachers** and **students** manage academic work from one secure portal: people, departments, courses, semesters, enrollment, attendance, examinations, results, announcements, notifications and analytics.

![Admin dashboard](docs/screenshots/admin-dashboard.png)

## Features

| Area | Highlights |
|---|---|
| **Authentication** | Email/password login, bcrypt hashing, 15-minute JWT access tokens, rotating HttpOnly refresh cookie with reuse detection, logout, change password, login rate limiting, no public sign-up |
| **Role-based access** | Separate dashboards and navigation for ADMIN, TEACHER and STUDENT; every permission enforced on the backend, including ownership and course-assignment checks |
| **Students & teachers** | Create (account + profile in one transaction), edit, search, filter, paginate, activate/deactivate, archive/restore, profile pages |
| **Departments, courses, semesters** | Codes, heads, credits, programme levels, academic years, current semester; deletion blocked when dependent records exist |
| **Course assignments & enrollment** | Teacher ↔ course per semester; bulk enrollment with eligibility checks (department, semester level, active account) and duplicate prevention |
| **Attendance** | Present / late / absent per day by the assigned teacher only; no future dates, no duplicates, enrolled students only; audited corrections; percentages and threshold alerts |
| **Examinations & results** | Exams with total/passing marks, validated marks entry, configurable grade scale, results hidden until admin publishes, correction workflow for published results |
| **Announcements & notifications** | Target all / students / teachers / a department / a course with publish and expiry dates; in-app notifications with unread count, mark read / mark all read |
| **Reports & analytics** | Live dashboards, department/enrollment/attendance/exam reports, pass percentages, grade distribution, CSV export |
| **Operations** | Audit log, settings page, Swagger docs, Postman collection, health endpoint, seed scripts |

## Technology stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Context API, React Hook Form + Zod, Recharts, Lucide icons
- **Backend:** Node.js (≥ 20, ES modules), Express 5, Mongoose 9, JWT, bcryptjs, Zod, Helmet, CORS, express-rate-limit, Swagger UI
- **Database:** MongoDB Atlas (replica set → multi-document transactions)
- **Testing:** Vitest, Supertest, mongodb-memory-server (replica set), React Testing Library, Newman/Postman
- **Deployment:** Render (API), Vercel (SPA), MongoDB Atlas

## Architecture

```mermaid
flowchart TB
    subgraph Presentation["Presentation – frontend/ (Vercel)"]
        Pages[Pages per role] --> Components[Reusable components]
        Pages --> Hooks[Hooks: useFetch, useListQuery, useAction]
        Hooks --> Services[Axios service layer<br/>token refresh interceptor]
        Auth[AuthContext + ProtectedRoute] --> Pages
    end
    subgraph Application["Application – backend/ (Render)"]
        MW[Helmet · CORS · rate limit · sanitize] --> Routes[/api/v1 routes/]
        Routes --> V[Zod validators] --> AZ[authenticate · authorize]
        AZ --> C[Controllers] --> S[Services: business rules,<br/>transactions, audit, notifications]
        S --> M[Mongoose models]
        EH[Central error handler]
    end
    subgraph Data["Data – MongoDB Atlas"]
        DB[(16 collections<br/>indexes · unique constraints)]
    end
    Services -->|HTTPS JSON| MW
    M --> DB
```

Backend layout (`backend/src`): `config/` (env validation, DB, constants) · `models/` · `validators/` · `middleware/` · `routes/` · `controllers/` (thin HTTP adapters) · `services/` (all business logic) · `utils/` · `seeds/` · `docs/` (OpenAPI) · `app.js` · `server.js`.

Frontend layout (`frontend/src`): `components/` · `layouts/` · `pages/{auth,admin,teacher,student,shared}` · `routes/` · `context/` · `hooks/` · `services/` · `utils/` · `validators/`.

## Getting started

### Prerequisites

- Node.js 20+ (developed on Node 24) and npm
- A MongoDB **replica set**: a MongoDB Atlas cluster, or the bundled local one (`npm run db:local`, no MongoDB installation needed)

### 1. Install

```bash
git clone <your-fork-url> smart-campus
cd smart-campus
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Backend (`backend/.env`):

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | Default `5000` |
| `NODE_ENV` | no | `development` / `production` / `test` |
| `MONGODB_URI` | yes | Atlas URI, or `mongodb://127.0.0.1:27018/smart_campus?replicaSet=rs0` with `npm run db:local` |
| `JWT_ACCESS_SECRET` | yes | ≥ 32 random characters |
| `JWT_REFRESH_SECRET` | yes | ≥ 32 random characters, different from the access secret |
| `COOKIE_SECRET` | yes | ≥ 16 random characters |
| `CLIENT_URL` | yes | Allowed frontend origin(s), comma-separated |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_DAYS` | no | Default `15m` / `7` |
| `COOKIE_SAMESITE`, `TRUST_PROXY` | no | See [deployment guide](docs/DEPLOYMENT.md) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | for `seed:admin` | Initial admin provisioning |

Generate secrets: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Frontend (`frontend/.env`): `VITE_API_URL=http://localhost:5000/api/v1`

The API validates its configuration at startup and exits with a clear message if anything is missing.

### 3. Run locally

```bash
# terminal 1 – local replica-set database (skip if using Atlas)
cd backend && npm run db:local

# terminal 2 – demo data (development only; wipes the database)
cd backend && npm run seed

# terminal 2 – API on http://localhost:5000
npm run dev

# terminal 3 – web app on http://localhost:5173
cd frontend && npm run dev
```

Demo accounts (all data is fictional; emails use the reserved `smartcampus.example` domain):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@smartcampus.example` | `SEED_ADMIN_PASSWORD` (local-only default `Admin@Local123`) |
| Teacher | `priya.raman@smartcampus.example`, `arun.mehta@smartcampus.example` | `SEED_DEMO_PASSWORD` (local-only default `Password@123`) |
| Student | `student@smartcampus.example` | `SEED_DEMO_PASSWORD` |

The defaults only work when `MONGODB_URI` points at this machine. For any other database (Atlas)
the seed refuses to run unless both `SEED_DEMO_PASSWORD` and `SEED_ADMIN_PASSWORD` are set, are
different, and are not the defaults. The seed never prints passwords.

**Resetting a public demo:** `npm run demo:reset` wipes and re-creates the demo data. It only runs on a
database that `npm run seed` marked as a demo (a `demo_marker` document); on any other database it
refuses and changes nothing. `npm run seed` itself refuses to wipe a database that has users but no
marker (unless `--force`).

For a real installation provision the first admin instead of seeding:
`ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin`

## API documentation

- Swagger UI: `http://localhost:5000/api/v1/docs` (spec at `/api/v1/docs.json`)
- Endpoint reference with roles, bodies and query parameters: [docs/API.md](docs/API.md)
- Postman collection: [docs/postman/smart-campus.postman_collection.json](docs/postman/smart-campus.postman_collection.json) – run *Auth → login* first; the token is stored automatically
- Regenerate both from the route table: `cd backend && npm run docs:generate`

All endpoints live under `/api/v1` and return `{ success, message, data, meta? }` or `{ success: false, message, errors[] }`.

## Database design

16 collections (13 required + `settings`, `auditLogs`), ObjectId references, unique and compound indexes (no duplicate enrollment, attendance or results), transactions for multi-document writes. See [docs/DATABASE.md](docs/DATABASE.md) for the ER diagram, index list and transaction inventory.

## Testing

```bash
cd backend && npm test    # 115 API, authorization and integration tests (in-memory MongoDB replica set)
cd frontend && npm test   # 17 component/route tests (jsdom)
cd frontend && npm run build
```

Backend suites: authentication (tokens, rotation, reuse detection, CSRF, rate limiting, injection), role authorization, student/teacher CRUD, departments/semesters/courses, enrollment, attendance rules and percentages, examinations/grading/publication/corrections, announcements/notifications, reports/CSV/audit, and an end-to-end workflow (admin creates student → teacher marks attendance → student views attendance → teacher enters marks → admin publishes → student views results).

Frontend suites: login form, protected routes, role-based navigation, student form (validation, payload, server errors), dashboard rendering.

## Deployment

Render (API) + Vercel (SPA) + MongoDB Atlas. `render.yaml` and `frontend/vercel.json` (SPA rewrites, security headers) are included. Step-by-step instructions, environment variables, the Safari cookie consideration and a verification checklist are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Security

Summary of controls and how each was verified: [docs/SECURITY.md](docs/SECURITY.md).

## Screenshots

| | |
|---|---|
| ![Students](docs/screenshots/admin-students.png) | ![Teacher dashboard](docs/screenshots/teacher-dashboard.png) |
| ![Student dashboard](docs/screenshots/student-dashboard.png) | ![Student results](docs/screenshots/student-results.png) |

Mobile navigation:

<img src="docs/screenshots/mobile-navigation.png" alt="Mobile navigation" width="260" />

## Project progress

Phase checklist and status: [docs/PROJECT_PROGRESS.md](docs/PROJECT_PROGRESS.md).

## Future enhancements

- Email delivery for notifications and self-service password reset
- Multi-factor authentication for administrators
- Timetable / class scheduling and room allocation
- Fee management and payment integration
- Bulk CSV import of students and teachers
- GPA/CGPA transcripts across semesters and PDF report cards
- Real-time notifications over WebSockets
- Redis-backed rate limiting for multi-instance deployments

## License

MIT
