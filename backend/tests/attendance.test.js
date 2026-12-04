import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAcademicFixture, createTeacherDirect, createStudentDirect } from './helpers.js';
import { Attendance, AuditLog } from '../src/models/index.js';

const day = (offset) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

describe('Attendance', () => {
  let fx; let body;
  beforeAll(async () => {
    fx = await createAcademicFixture();
    body = (date, records) => ({
      course: String(fx.course._id), semester: String(fx.semester._id), date,
      records: records || [
        { student: String(fx.s1.student._id), status: 'present' },
        { student: String(fx.s2.student._id), status: 'absent' },
      ],
    });
  });

  it('assigned teacher marks attendance', async () => {
    const res = await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(-1)));
    expect(res.status).toBe(201);
    expect(res.body.data.count).toBe(2);
    expect(await Attendance.countDocuments({ course: fx.course._id })).toBe(2);
  });

  it('prevents duplicate attendance for the same student/course/date', async () => {
    const res = await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(-1)));
    expect(res.status).toBe(409);
    await expect(Attendance.create({
      student: fx.s1.student._id, course: fx.course._id, semester: fx.semester._id, teacher: fx.teacher.teacher._id,
      date: new Date(`${day(-1)}T00:00:00Z`), status: 'present', markedBy: fx.teacher.user._id,
    })).rejects.toThrow(/duplicate key/);
  });

  it('prevents future attendance', async () => {
    const res = await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(2)));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/future/);
  });

  it('only enrolled students can receive attendance', async () => {
    const outsider = await createStudentDirect(fx.department);
    const res = await api().post('/api/v1/attendance').set(auth(fx.teacher.token))
      .send(body(day(-2), [{ student: String(outsider.student._id), status: 'present' }]));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/enrolled/);
  });

  it('only assigned teachers can mark attendance', async () => {
    const other = await createTeacherDirect(fx.department);
    const res = await api().post('/api/v1/attendance').set(auth(other.token)).send(body(day(-3)));
    expect(res.status).toBe(403);
    // Admins cannot mark attendance either (they correct it instead).
    expect((await api().post('/api/v1/attendance').set(auth(fx.admin.token)).send(body(day(-3)))).status).toBe(403);
  });

  it('rejects invalid statuses and duplicate students in one request', async () => {
    const bad = await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(-4), [{ student: String(fx.s1.student._id), status: 'sleeping' }]));
    expect(bad.status).toBe(400);
    const dup = await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(-4), [
      { student: String(fx.s1.student._id), status: 'present' }, { student: String(fx.s1.student._id), status: 'absent' },
    ]));
    expect(dup.status).toBe(400);
  });

  it('returns the attendance sheet with existing statuses', async () => {
    const res = await api().get('/api/v1/attendance/sheet').set(auth(fx.teacher.token))
      .query({ course: String(fx.course._id), semester: String(fx.semester._id), date: day(-1) });
    expect(res.status).toBe(200);
    expect(res.body.data.alreadyMarked).toBe(true);
    expect(res.body.data.students.map((s) => s.status).sort()).toEqual(['absent', 'present']);
  });

  it('calculates attendance percentage from actual records', async () => {
    await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(-5), [
      { student: String(fx.s1.student._id), status: 'late' }, { student: String(fx.s2.student._id), status: 'present' },
    ]));
    await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send(body(day(-6), [
      { student: String(fx.s1.student._id), status: 'absent' }, { student: String(fx.s2.student._id), status: 'present' },
    ]));
    // s1: present, late, absent -> (1 present + 1 late counted as present) / 3 = 66.67%
    const summary = await api().get('/api/v1/attendance/summary').set(auth(fx.teacher.token)).query({ course: String(fx.course._id), semester: String(fx.semester._id) });
    expect(summary.status).toBe(200);
    expect(summary.body.data.totalSessions).toBe(3);
    const alice = summary.body.data.items.find((i) => String(i.student._id) === String(fx.s1.student._id));
    expect(alice).toMatchObject({ present: 1, late: 1, absent: 1, total: 3, percentage: 66.67 });
    const bob = summary.body.data.items.find((i) => String(i.student._id) === String(fx.s2.student._id));
    expect(bob.percentage).toBe(66.67);

    const csv = await api().get('/api/v1/attendance/summary').set(auth(fx.teacher.token)).query({ course: String(fx.course._id), format: 'csv' });
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.split('\r\n')[0]).toContain('Attendance %');
  });

  it('student views own attendance and percentage', async () => {
    const res = await api().get('/api/v1/attendance/me/summary').set(auth(fx.s1.token));
    expect(res.status).toBe(200);
    expect(res.body.data.overall).toMatchObject({ total: 3, percentage: 66.67 });
    const history = await api().get('/api/v1/attendance').set(auth(fx.s1.token));
    expect(history.body.data).toHaveLength(3);
  });

  it('allows authorised corrections with an audit trail', async () => {
    const rec = await Attendance.findOne({ student: fx.s2.student._id, date: new Date(`${day(-1)}T00:00:00Z`) });
    const noReason = await api().patch(`/api/v1/attendance/${rec._id}`).set(auth(fx.teacher.token)).send({ status: 'present' });
    expect(noReason.status).toBe(400);
    const res = await api().patch(`/api/v1/attendance/${rec._id}`).set(auth(fx.teacher.token)).send({ status: 'present', reason: 'Medical certificate provided' });
    expect(res.status).toBe(200);
    const updated = await Attendance.findById(rec._id).lean();
    expect(updated.status).toBe('present');
    expect(updated.corrections[0]).toMatchObject({ previousStatus: 'absent', newStatus: 'present', reason: 'Medical certificate provided' });
    expect(await AuditLog.exists({ action: 'ATTENDANCE_CORRECTED', entityId: rec._id })).toBeTruthy();
    // Students cannot correct.
    expect((await api().patch(`/api/v1/attendance/${rec._id}`).set(auth(fx.s1.token)).send({ status: 'absent', reason: 'hack' })).status).toBe(403);
  });
});
