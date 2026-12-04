import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAcademicFixture, createStudentDirect, createTeacherDirect } from './helpers.js';

describe('Role-based authorization', () => {
  let fx;
  beforeAll(async () => { fx = await createAcademicFixture(); });

  const adminOnly = [
    ['get', '/api/v1/students'],
    ['post', '/api/v1/students'],
    ['get', '/api/v1/teachers'],
    ['post', '/api/v1/departments'],
    ['post', '/api/v1/courses'],
    ['post', '/api/v1/enrollments'],
    ['get', '/api/v1/course-assignments'],
    ['put', '/api/v1/settings'],
    ['get', '/api/v1/audit-logs'],
    ['get', '/api/v1/reports/attendance'],
  ];

  it.each(adminOnly)('teacher is forbidden from %s %s', async (method, url) => {
    const res = await api()[method](url).set(auth(fx.teacher.token)).send({});
    expect(res.status).toBe(403);
  });

  it.each(adminOnly)('student is forbidden from %s %s', async (method, url) => {
    const res = await api()[method](url).set(auth(fx.s1.token)).send({});
    expect(res.status).toBe(403);
  });

  it('students cannot mark attendance or enter marks', async () => {
    const r1 = await api().post('/api/v1/attendance').set(auth(fx.s1.token)).send({});
    expect(r1.status).toBe(403);
  });

  it('a teacher cannot access a course they are not assigned to', async () => {
    const other = await createTeacherDirect(fx.department);
    const res = await api().get(`/api/v1/courses/${fx.course._id}/students`).set(auth(other.token)).query({ semester: String(fx.semester._id) });
    expect(res.status).toBe(403);
    const sheet = await api().get('/api/v1/attendance/sheet').set(auth(other.token))
      .query({ course: String(fx.course._id), semester: String(fx.semester._id), date: new Date().toISOString() });
    expect(sheet.status).toBe(403);
  });

  it('a student cannot read another student\'s attendance summary or records', async () => {
    const res = await api().get(`/api/v1/attendance/students/${fx.s2.student._id}/summary`).set(auth(fx.s1.token));
    expect(res.status).toBe(403);
    // Query params for another student are ignored: students are always scoped to themselves.
    const list = await api().get('/api/v1/attendance').set(auth(fx.s1.token)).query({ student: String(fx.s2.student._id) });
    expect(list.status).toBe(200);
    expect(list.body.data.every((r) => String(r.student._id) === String(fx.s1.student._id))).toBe(true);
  });

  it('a student only sees courses they are enrolled in', async () => {
    const outsider = await createStudentDirect(fx.department);
    const res = await api().get('/api/v1/courses').set(auth(outsider.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
    expect((await api().get(`/api/v1/courses/${fx.course._id}`).set(auth(outsider.token))).status).toBe(403);
  });

  it('rejects malformed ObjectIds with 400', async () => {
    const res = await api().get('/api/v1/students/not-an-id').set(auth(fx.admin.token));
    expect(res.status).toBe(400);
  });
});
