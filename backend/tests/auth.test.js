import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAdmin, createDepartment, createStudentDirect, PASSWORD } from './helpers.js';
import { User } from '../src/models/index.js';

const XHR = { 'X-Requested-With': 'XMLHttpRequest' };
const cookieFrom = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith('sc_refresh='))?.split(';')[0];

describe('Authentication', () => {
  let admin;
  beforeAll(async () => { admin = await createAdmin(); });

  it('logs in with valid credentials, returns an access token and sets an HttpOnly refresh cookie', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: admin.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.user).toMatchObject({ email: admin.email, role: 'ADMIN' });
    expect(res.body.data.user.password).toBeUndefined();
    const raw = res.headers['set-cookie'].join(';');
    expect(raw).toMatch(/sc_refresh=/);
    expect(raw).toMatch(/HttpOnly/i);
  });

  it('never stores plain-text passwords', async () => {
    const u = await User.findOne({ email: admin.email }).select('+password').lean();
    expect(u.password).not.toBe(PASSWORD);
    expect(u.password).toMatch(/^\$2[aby]\$12\$/);
  });

  it('rejects invalid credentials with a generic message', async () => {
    const wrongPwd = await api().post('/api/v1/auth/login').send({ email: admin.email, password: 'Wrong@1234' });
    const unknown = await api().post('/api/v1/auth/login').send({ email: 'nobody@test.edu', password: 'Wrong@1234' });
    expect(wrongPwd.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPwd.body.message).toBe(unknown.body.message);
  });

  it('validates login input', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: 'not-an-email', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('rejects NoSQL operator injection in login', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  it('returns the current user from /auth/me and rejects missing/invalid tokens', async () => {
    const ok = await api().get('/api/v1/auth/me').set(auth(admin.token));
    expect(ok.status).toBe(200);
    expect(ok.body.data.role).toBe('ADMIN');
    expect((await api().get('/api/v1/auth/me')).status).toBe(401);
    expect((await api().get('/api/v1/auth/me').set(auth('garbage'))).status).toBe(401);
  });

  it('rotates refresh tokens and detects reuse of an old token', async () => {
    const login = await api().post('/api/v1/auth/login').send({ email: admin.email, password: PASSWORD });
    const first = cookieFrom(login);

    const r1 = await api().post('/api/v1/auth/refresh').set('Cookie', first).set(XHR);
    expect(r1.status).toBe(200);
    expect(r1.body.data.accessToken).toBeTypeOf('string');
    const second = cookieFrom(r1);
    expect(second).not.toBe(first);

    // Re-using the rotated token is treated as theft: rejected and all sessions revoked.
    const reuse = await api().post('/api/v1/auth/refresh').set('Cookie', first).set(XHR);
    expect(reuse.status).toBe(401);
    const afterRevoke = await api().post('/api/v1/auth/refresh').set('Cookie', second).set(XHR);
    expect(afterRevoke.status).toBe(401);
  });

  it('requires the CSRF header and an allowed origin for refresh', async () => {
    const login = await api().post('/api/v1/auth/login').send({ email: admin.email, password: PASSWORD });
    const cookie = cookieFrom(login);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(403);
    const evil = await api().post('/api/v1/auth/refresh').set('Cookie', cookie).set(XHR).set('Origin', 'https://evil.example');
    expect(evil.status).toBe(403);
  });

  it('logout revokes the refresh token', async () => {
    const login = await api().post('/api/v1/auth/login').send({ email: admin.email, password: PASSWORD });
    const cookie = cookieFrom(login);
    expect((await api().post('/api/v1/auth/logout').set('Cookie', cookie).set(XHR)).status).toBe(200);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie).set(XHR)).status).toBe(401);
  });

  it('blocks deactivated accounts at login and on existing tokens', async () => {
    const dept = await createDepartment();
    const s = await createStudentDirect(dept);
    await User.updateOne({ _id: s.user._id }, { isActive: false });
    expect((await api().get('/api/v1/auth/me').set(auth(s.token))).status).toBe(403);
    expect((await api().post('/api/v1/auth/login').send({ email: s.email, password: PASSWORD })).status).toBe(403);
  });

  it('changes password with validation and requires re-login', async () => {
    const dept = await createDepartment();
    const s = await createStudentDirect(dept);
    const weak = await api().patch('/api/v1/auth/change-password').set(auth(s.token)).send({ currentPassword: PASSWORD, newPassword: 'short' });
    expect(weak.status).toBe(400);
    const wrong = await api().patch('/api/v1/auth/change-password').set(auth(s.token)).send({ currentPassword: 'Nope@12345', newPassword: 'NewPass@123' });
    expect(wrong.status).toBe(400);
    const ok = await api().patch('/api/v1/auth/change-password').set(auth(s.token)).send({ currentPassword: PASSWORD, newPassword: 'NewPass@123' });
    expect(ok.status).toBe(200);
    expect((await api().post('/api/v1/auth/login').send({ email: s.email, password: 'NewPass@123' })).status).toBe(200);
  });

  it('there is no public registration endpoint', async () => {
    const res = await api().post('/api/v1/auth/register').send({ email: 'x@y.com', password: 'Password@123', role: 'ADMIN' });
    expect(res.status).toBe(404);
  });
});

describe('Login rate limiting', () => {
  it('returns 429 after too many failed attempts', async () => {
    const { createApp } = await import('../src/app.js');
    const request = (await import('supertest')).default;
    const fresh = createApp();
    let last;
    for (let i = 0; i < 11; i += 1) {
      last = await request(fresh).post('/api/v1/auth/login').send({ email: 'brute@test.edu', password: 'Wrong@1234' });
    }
    expect(last.status).toBe(429);
  });
});
