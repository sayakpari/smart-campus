# Deployment Guide

Target topology:

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| V[Vercel<br/>React SPA - frontend/dist]
    B -->|HTTPS /api/v1<br/>Bearer token + refresh cookie| R[Render<br/>Node.js API - backend]
    R -->|TLS, SRV URI| M[(MongoDB Atlas<br/>replica set)]
```

Deploy in this order: **Atlas → Render → Vercel → update Render `CLIENT_URL` → verify**.

---

## 1. MongoDB Atlas

1. Create a project and a cluster (M0 free tier is fine; every Atlas cluster is a replica set, so transactions work).
2. **Database Access → Add database user**
   - Authentication: password (generate a strong one).
   - Privileges: *Specific privileges* → `readWrite` on database `smart_campus` only (least privilege – not `atlasAdmin`).
3. **Network Access → Add IP address**
   - Render free/starter web services do not have static outbound IPs. Either:
     - use a Render plan with **static outbound IPs** and allow only those (recommended), or
     - allow `0.0.0.0/0` and rely on the strong database password + TLS (document this decision; rotate the password if it leaks).
4. **Connect → Drivers** – copy the SRV connection string and add the database name:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/smart_campus?retryWrites=true&w=majority`
5. Verify connectivity locally (optional): put the URI in `backend/.env` and run `npm start` – the log shows `MongoDB connected`, and `GET /api/v1/health` reports `"database":"connected"`.

## 2. Backend on Render

Option A – **Blueprint**: in Render choose *New → Blueprint*, select the repository; `render.yaml` defines the service.
Option B – **Manual web service**:

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Runtime | Node |
| Build command | `npm ci --omit=dev` (production dependencies only, exactly as locked) |
| Start command | `npm start` |
| Health check path | `/api/v1/health` |

Environment variables (Render → Environment):

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Atlas SRV URI from step 1 |
| `JWT_ACCESS_SECRET` | random ≥ 32 chars (Blueprint generates it) |
| `JWT_REFRESH_SECRET` | different random ≥ 32 chars |
| `COOKIE_SECRET` | random ≥ 16 chars |
| `CLIENT_URL` | the Vercel URL, e.g. `https://smart-campus.vercel.app` (comma-separate several) |
| `JWT_ACCESS_EXPIRES_IN` | `15m` |
| `JWT_REFRESH_EXPIRES_DAYS` | `7` |
| `COOKIE_SAMESITE` | `none` (frontend and API are on different sites; use `lax` only with the Vercel proxy below) |
| `TRUST_PROXY` | `1` (use `2` if you also proxy through Vercel, see below) |
| `API_RATE_LIMIT` | `1000` requests per IP per 15 minutes (raise it if many users share one campus IP) |

Generate secrets with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

The server listens on `process.env.PORT` (Render injects it) and validates all variables at startup – a missing or weak secret stops the process with a clear message in the Render logs.

### Provision the first administrator

Public registration does not exist. In the Render **Shell** (or locally against the production URI):

```bash
ADMIN_EMAIL=you@university.edu ADMIN_PASSWORD='A-Strong-Passw0rd' ADMIN_NAME='Registrar' npm run seed:admin
```

Do not store `ADMIN_PASSWORD` as a permanent environment variable.

### Optional: public demo data

For a portfolio demo, seed fictional data once from your own computer, pointing at the Atlas URI
(the seed refuses a remote database unless both passwords are set, differ, and are not the defaults):

```bash
cd backend
# backend/.env: MONGODB_URI=<Atlas URI>, NODE_ENV=development, plus the JWT/cookie secrets
SEED_DEMO_PASSWORD='<public demo password>' SEED_ADMIN_PASSWORD='<private admin password>' npm run seed
```

The seed marks the database as a demo. To wipe visitor changes later (from your computer or the Render Shell):

```bash
SEED_DEMO_PASSWORD='<same demo password>' SEED_ADMIN_PASSWORD='<same admin password>' npm run demo:reset
```

`demo:reset` refuses any database without the demo marker, so it can never wipe a real database.
To show the demo teacher/student login on the sign-in page, set `VITE_DEMO_PASSWORD` on Vercel to the
demo password (it becomes public; never use the admin password there). Never seed a real university's database.

## 3. Frontend on Vercel

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `VITE_API_URL=https://<your-render-service>.onrender.com/api/v1` |

`frontend/vercel.json` rewrites every path to `index.html`, so deep links such as `/admin/students/123` work on refresh, and adds security headers and long-term caching for hashed assets.

After the first deploy, copy the Vercel production URL into Render's `CLIENT_URL` and redeploy the backend so CORS and the CSRF origin check accept it.

### Cookies across sites (Safari) – optional same-origin proxy

With the default setup the refresh cookie is set by `onrender.com` while the page is on `vercel.app`, so it is a *third-party* cookie (`SameSite=None; Secure`). Chrome, Edge and Firefox accept it; **Safari blocks third-party cookies by default**, so Safari users would have to sign in again after every page reload (login itself still works).

To make the cookie first-party, proxy the API through Vercel:

1. Add this rewrite **before** the SPA fallback in `frontend/vercel.json`:
   ```json
   { "source": "/api/:path*", "destination": "https://<your-render-service>.onrender.com/api/:path*" }
   ```
2. Set `VITE_API_URL=/api/v1` on Vercel.
3. On Render set `COOKIE_SAMESITE=lax` and `TRUST_PROXY=2`.

Note: while Render is waking up, a proxied request can take a long time or fail. The app shows a
"server is waking up" banner and retries automatically in both setups.

## 4. Production verification checklist

Run after each deployment (replace the URLs):

```bash
API=https://<render-service>.onrender.com/api/v1
curl -s $API/health                                    # {"success":true,...,"database":"connected"}
curl -s -o /dev/null -w "%{http_code}\n" $API/students # 401 (protected)
curl -s -i -X OPTIONS $API/students -H "Origin: https://<vercel-app>" -H "Access-Control-Request-Method: GET" | grep -i access-control-allow-origin
```

In the browser:

- [ ] Admin, teacher and student can sign in; reload keeps the session.
- [ ] Admin creates a department, semester, course, teacher and student.
- [ ] Admin assigns the teacher and enrolls the student.
- [ ] Teacher marks attendance; student sees the percentage.
- [ ] Teacher enters marks; student cannot see them; admin publishes; student sees the result and a notification.
- [ ] Direct navigation to a deep link (e.g. `/admin/students`) works, and refreshing it keeps you there.
- [ ] After 15+ idle minutes, the first visit shows "The server is waking up…" and then loads by itself.
- [ ] On a phone, the ☰ menu works and no page scrolls sideways.
- [ ] Swagger UI loads at `$API/docs`.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Render deploy exits immediately with `[config] Invalid or missing environment variables` | Set the listed variables. |
| `MongoServerSelectionError` | Atlas Network Access does not allow Render's IP, or the URI/password is wrong. |
| Browser shows CORS errors | `CLIENT_URL` on Render must exactly match the Vercel origin (scheme + host, no trailing slash). |
| Logged out after every reload | Third-party cookies blocked (Safari) → use the proxy setup above. |
| `Transaction numbers are only allowed on a replica set member` | You are using a standalone local `mongod`; use Atlas or `npm run db:local`. |
| First request after idle is slow | Render free instances sleep after ~15 idle minutes; the first request takes up to a minute. The app shows a "waking up" banner and retries. |
| `429 Too many requests` for many users at once | Users share one public IP (campus network): raise `API_RATE_LIMIT` on Render. |
