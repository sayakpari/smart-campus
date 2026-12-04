import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAdmin, createDepartment, createSemester, createCourse, createStudentDirect } from './helpers.js';
import { Enrollment, Notification } from '../src/models/index.js';

describe('Enrollment', () => {
  let admin; let dept; let otherDept; let semester; let course; let advanced; let s1; let s2; let foreign; let junior;
  beforeAll(async () => {
    admin = await createAdmin();
    dept = await createDepartment();
    otherDept = await createDepartment();
    semester = await createSemester();
    course = await createCourse(dept, { semesterLevel: 1 });
    advanced = await createCourse(dept, { semesterLevel: 5 });
    s1 = await createStudentDirect(dept, { semester: 3 });
    s2 = await createStudentDirect(dept, { semester: 1 });
    foreign = await createStudentDirect(otherDept, { semester: 3 });
    junior = await createStudentDirect(dept, { semester: 2 });
  });

  const enroll = (students, c = course) => api().post('/api/v1/enrollments').set(auth(admin.token))
    .send({ course: String(c._id), semester: String(semester._id), students: students.map((s) => String(s.student._id)) });

  it('enrolls eligible students and notifies them', async () => {
    const res = await enroll([s1, s2]);
    expect(res.status).toBe(201);
    expect(res.body.data.enrolled).toBe(2);
    expect(res.body.data.skipped).toEqual([]);
    expect(await Notification.countDocuments({ user: s1.user._id, type: 'enrollment' })).toBe(1);
  });

  it('prevents duplicate enrollment', async () => {
    const res = await enroll([s1]);
    expect(res.status).toBe(200);
    expect(res.body.data.enrolled).toBe(0);
    expect(res.body.data.skipped[0].reason).toBe('Already enrolled');
    expect(await Enrollment.countDocuments({ student: s1.student._id, course: course._id })).toBe(1);
  });

  it('enforces the compound unique index at database level', async () => {
    await expect(Enrollment.create({ student: s1.student._id, course: course._id, semester: semester._id })).rejects.toThrow(/duplicate key/);
  });

  it('validates department and semester-level eligibility', async () => {
    const res = await enroll([foreign]);
    expect(res.body.data.skipped[0].reason).toMatch(/different department/);
    const lvl = await enroll([junior], advanced);
    expect(lvl.body.data.skipped[0].reason).toMatch(/requires semester 5/);
  });

  it('lists course-wise and student-wise enrollments', async () => {
    const byCourse = await api().get('/api/v1/enrollments').set(auth(admin.token)).query({ course: String(course._id) });
    expect(byCourse.body.data).toHaveLength(2);
    const byStudent = await api().get('/api/v1/enrollments').set(auth(admin.token)).query({ student: String(s1.student._id) });
    expect(byStudent.body.data).toHaveLength(1);
    const mine = await api().get('/api/v1/enrollments/me').set(auth(s1.token));
    expect(mine.body.data[0].course.code).toBe(course.code);
  });

  it('withdraws and re-enrolls', async () => {
    const e = await Enrollment.findOne({ student: s2.student._id, course: course._id });
    const w = await api().patch(`/api/v1/enrollments/${e._id}/withdraw`).set(auth(admin.token));
    expect(w.status).toBe(200);
    expect(w.body.data.status).toBe('withdrawn');
    expect((await api().patch(`/api/v1/enrollments/${e._id}/withdraw`).set(auth(admin.token))).status).toBe(400);
    const again = await enroll([s2]);
    expect(again.body.data.enrolled).toBe(1);
    expect((await Enrollment.findById(e._id)).status).toBe('enrolled');
  });

  it('rejects enrollment in inactive courses or completed semesters', async () => {
    const inactive = await createCourse(dept, { isActive: false });
    expect((await enroll([s1], inactive)).status).toBe(400);
    const done = await createSemester({ status: 'completed', isCurrent: false });
    const res = await api().post('/api/v1/enrollments').set(auth(admin.token)).send({ course: String(course._id), semester: String(done._id), students: [String(s1.student._id)] });
    expect(res.status).toBe(400);
  });
});
