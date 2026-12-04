import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAdmin, uid, PASSWORD, login } from './helpers.js';

/**
 * End-to-end workflow through the public API only:
 * admin sets up academics -> creates student & teacher -> enrolls -> teacher marks attendance ->
 * student views attendance -> teacher enters marks -> admin publishes -> student views results.
 */
describe('Full academic workflow (integration)', () => {
  const ctx = {};
  beforeAll(async () => { ctx.admin = await createAdmin(); });

  it('admin sets up department, semester and course', async () => {
    const A = auth(ctx.admin.token);
    ctx.dept = (await api().post('/api/v1/departments').set(A).send({ code: `I${uid().slice(-5)}`, name: 'Integration Dept' })).body.data;
    const start = new Date(Date.now() - 30 * 86400000).toISOString();
    const end = new Date(Date.now() + 60 * 86400000).toISOString();
    ctx.sem = (await api().post('/api/v1/semesters').set(A).send({ name: 'Integration', academicYear: '2026-2027', startDate: start, endDate: end, isCurrent: true, status: 'active' })).body.data;
    ctx.course = (await api().post('/api/v1/courses').set(A).send({ code: `IT${uid().slice(-5)}`, title: 'Integration Testing', department: ctx.dept._id, credits: 3, semesterLevel: 1 })).body.data;
    expect(ctx.dept._id && ctx.sem._id && ctx.course._id).toBeTruthy();
  });

  it('admin creates a student', async () => {
    ctx.studentEmail = `flow${uid().toLowerCase()}@test.edu`;
    const res = await api().post('/api/v1/students').set(auth(ctx.admin.token)).send({
      fullName: 'Flow Student', email: ctx.studentEmail, password: PASSWORD, studentId: `FL${uid().slice(-6)}`,
      dateOfBirth: '2005-01-01', department: ctx.dept._id, semester: 1, admissionDate: '2026-08-01',
    });
    expect(res.status).toBe(201);
    ctx.student = res.body.data;
  });

  it('admin creates a teacher, assigns the course and enrolls the student', async () => {
    ctx.teacherEmail = `flowt${uid().toLowerCase()}@test.edu`;
    const t = await api().post('/api/v1/teachers').set(auth(ctx.admin.token)).send({
      fullName: 'Flow Teacher', email: ctx.teacherEmail, password: PASSWORD, employeeId: `FT${uid().slice(-6)}`, department: ctx.dept._id, joiningDate: '2020-01-01',
    });
    expect(t.status).toBe(201);
    const a = await api().post('/api/v1/course-assignments').set(auth(ctx.admin.token)).send({ teacher: t.body.data._id, course: ctx.course._id, semester: ctx.sem._id });
    expect(a.status).toBe(201);
    const e = await api().post('/api/v1/enrollments').set(auth(ctx.admin.token)).send({ course: ctx.course._id, semester: ctx.sem._id, students: [ctx.student._id] });
    expect(e.body.data.enrolled).toBe(1);
    ctx.teacherToken = await login(ctx.teacherEmail);
    ctx.studentToken = await login(ctx.studentEmail);
  });

  it('teacher marks attendance', async () => {
    const T = auth(ctx.teacherToken);
    const sheet = await api().get('/api/v1/attendance/sheet').set(T).query({ course: ctx.course._id, semester: ctx.sem._id, date: new Date().toISOString() });
    expect(sheet.body.data.students).toHaveLength(1);
    for (const [offset, status] of [[0, 'present'], [1, 'present'], [2, 'absent'], [3, 'late']]) {
      const date = new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
      const res = await api().post('/api/v1/attendance').set(T).send({ course: ctx.course._id, semester: ctx.sem._id, date, records: [{ student: ctx.student._id, status }] });
      expect(res.status).toBe(201);
    }
  });

  it('student views attendance', async () => {
    const res = await api().get('/api/v1/attendance/me/summary').set(auth(ctx.studentToken));
    expect(res.body.data.overall).toMatchObject({ present: 2, absent: 1, late: 1, total: 4, percentage: 75 });
    expect(res.body.data.items[0].course.code).toBe(ctx.course.code);
  });

  it('teacher creates an exam and enters marks', async () => {
    const T = auth(ctx.teacherToken);
    ctx.exam = (await api().post('/api/v1/examinations').set(T).send({
      title: 'Integration Midterm', course: ctx.course._id, semester: ctx.sem._id, examDate: new Date().toISOString(), totalMarks: 100, passingMarks: 35,
    })).body.data;
    const sheet = await api().get(`/api/v1/examinations/${ctx.exam._id}/marks`).set(T);
    expect(sheet.body.data.students).toHaveLength(1);
    const res = await api().post(`/api/v1/examinations/${ctx.exam._id}/marks`).set(T).send({ marks: [{ student: ctx.student._id, marksObtained: 72 }] });
    expect(res.status).toBe(200);
    expect((await api().get('/api/v1/results/me').set(auth(ctx.studentToken))).body.data.summary.total).toBe(0);
  });

  it('admin publishes results and the student views them', async () => {
    const pub = await api().post(`/api/v1/examinations/${ctx.exam._id}/publish`).set(auth(ctx.admin.token));
    expect(pub.status).toBe(200);
    const res = await api().get('/api/v1/results/me').set(auth(ctx.studentToken));
    expect(res.body.data.summary).toMatchObject({ total: 1, passRate: 100 });
    expect(res.body.data.courses[0].results[0]).toMatchObject({ marksObtained: 72, grade: 'B+', isPass: true });
    const notes = await api().get('/api/v1/notifications').set(auth(ctx.studentToken));
    expect(notes.body.data.map((n) => n.type)).toEqual(expect.arrayContaining(['result', 'enrollment', 'account']));
  });
});
