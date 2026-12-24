import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createAdmin, PASSWORD, uid } from './helpers.js';

const WRONG = 'Wrong@12345';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The app trusts one proxy hop, so X-Forwarded-For sets the client IP seen by the limiters.
const login = (app, email, password, ip = '203.0.113.10') =>
  request(app).post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email, password });

describe('Per-account failed-login limit', () => {
  let admin;
  beforeAll(async () => { admin = await createAdmin(); });

  it('locks an account after 5 failures, even for the correct password, without affecting other accounts', async () => {
    const app = createApp();
    const other = await createAdmin();
    for (let i = 0; i < 5; i += 1) expect((await login(app, admin.email, WRONG)).status).toBe(401);
    const locked = await login(app, admin.email, PASSWORD);
    expect(locked.status).toBe(429);
    expect(locked.body.message).toMatch(/too many failed login attempts/i);
    expect((await login(app, other.email, PASSWORD)).status).toBe(200);
  });

  it('cannot be bypassed by changing IP address or the case/spacing of the email', async () => {
    const app = createApp();
    const target = await createAdmin();
    for (let i = 0; i < 5; i += 1) {
      const variant = i % 2 ? `  ${target.email.toUpperCase()} ` : target.email;
      expect((await login(app, variant, WRONG, `198.51.100.${i + 1}`)).status).toBe(401);
    }
    expect((await login(app, target.email, PASSWORD, '198.51.100.99')).status).toBe(429);
  });

  it('responds identically for unknown and existing emails, so it does not reveal which exist', async () => {
    const app = createApp();
    const real = await createAdmin();
    const ghost = `ghost${uid().toLowerCase()}@test.edu`;
    const seq = async (email, ip) => {
      const out = [];
      for (let i = 0; i < 6; i += 1) {
        const r = await login(app, email, WRONG, ip);
        out.push({ status: r.status, body: r.body });
      }
      return out;
    };
    const realSeq = await seq(real.email, '192.0.2.1');
    const ghostSeq = await seq(ghost, '192.0.2.2');
    expect(realSeq.map((r) => r.status)).toEqual([401, 401, 401, 401, 401, 429]);
    expect(ghostSeq).toEqual(realSeq);
  });

  it('expires by itself after the window', async () => {
    // Each failed attempt spends real bcrypt time, so the window must outlast the 5 attempts.
    const windowMs = 4000;
    const app = createApp({ accountLoginLimiter: { windowMs } });
    const user = await createAdmin();
    const start = Date.now();
    for (let i = 0; i < 5; i += 1) await login(app, user.email, WRONG);
    expect((await login(app, user.email, PASSWORD)).status).toBe(429);
    await sleep(Math.max(0, start + windowMs + 300 - Date.now()));
    expect((await login(app, user.email, PASSWORD)).status).toBe(200);
  });

  it('successful logins do not count towards the limit', async () => {
    const app = createApp();
    const user = await createAdmin();
    for (let i = 0; i < 8; i += 1) expect((await login(app, user.email, PASSWORD)).status).toBe(200);
  });
});

describe('Per-IP failed-login limit', () => {
  it('blocks one IP after 10 failures spread over many different emails', async () => {
    const app = createApp();
    for (let i = 0; i < 10; i += 1) {
      expect((await login(app, `spray${i}${uid().toLowerCase()}@test.edu`, WRONG, '203.0.113.50')).status).toBe(401);
    }
    expect((await login(app, `spray-last${uid().toLowerCase()}@test.edu`, WRONG, '203.0.113.50')).status).toBe(429);
    // A different IP is unaffected.
    expect((await login(app, `fresh${uid().toLowerCase()}@test.edu`, WRONG, '203.0.113.51')).status).toBe(401);
  });
});

describe('General API rate limit', () => {
  it('returns 429 with rate-limit headers once an IP exceeds the limit', async () => {
    const app = createApp({ apiLimiter: { limit: 3 } });
    const hit = (ip) => request(app).get('/api/v1/health').set('X-Forwarded-For', ip);
    for (let i = 0; i < 3; i += 1) {
      const ok = await hit('203.0.113.70');
      expect(ok.status).toBe(200);
      expect(ok.headers.ratelimit).toBeDefined();
    }
    const blocked = await hit('203.0.113.70');
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ success: false, message: 'Too many requests, please try again later' });
    expect((await hit('203.0.113.71')).status).toBe(200);
  });

  it('applies to every /api route, including authenticated ones', async () => {
    const app = createApp({ apiLimiter: { limit: 1 } });
    expect((await request(app).get('/api/v1/students').set('X-Forwarded-For', '203.0.113.80')).status).toBe(401);
    expect((await request(app).get('/api/v1/students').set('X-Forwarded-For', '203.0.113.80')).status).toBe(429);
  });

  it('uses the production default of 1000 requests per 15 minutes', async () => {
    const app = createApp({ apiLimiter: {} });
    const res = await request(app).get('/api/v1/health').set('X-Forwarded-For', '203.0.113.90');
    expect(res.headers['ratelimit-policy']).toMatch(/q=1000;\s*w=900/);
  });
});
