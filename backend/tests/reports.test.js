import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAcademicFixture } from './helpers.js';

describe('Reports and dashboards', () => {
  let fx;
  beforeAll(async () => {
    fx = await createAcademicFixture();
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    await api().post('/api/v1/attendance').set(auth(fx.teacher.token)).send({
      course: String(fx.course._id), semester: String(fx.semester._id), date: yesterday,
      records: [{ student: String(fx.s1.student._id), status: 'present' }, { student: String(fx.s2.student._id), status: 'absent' }],
    });
    const exam = (await api().post('/api/v1/examinations').set(auth(fx.teacher.token)).send({
      title: 'Final', course: String(fx.course._id), semester: String(fx.semester._id), examDate: yesterday, totalMarks: 100, passingMarks: 40,
    })).body.data;
    await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token)).send({
      marks: [{ student: String(fx.s1.student._id), marksObtained: 80 }, { student: String(fx.s2.student._id), marksObtained: 30 }],
    });
    await api().post(`/api/v1/examinations/${exam._id}/publish`).set(auth(fx.admin.token));
  });

  it('admin dashboard statistics come from the database', async () => {
    const res = await api().get('/api/v1/reports/dashboard').set(auth(fx.admin.token));
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.totals).toMatchObject({ students: 2, teachers: 1, departments: 1, courses: 1, enrollments: 2 });
    expect(d.attendance).toMatchObject({ present: 1, absent: 1, total: 2, percentage: 50 });
    expect(d.recentStudents).toHaveLength(2);
    expect(d.departments[0]).toMatchObject({ students: 2, teachers: 1, courses: 1 });
    expect(d.courseEnrollments[0].enrolled).toBe(2);
    expect(d.examPerformance[0]).toMatchObject({ students: 2, passed: 1, passPercent: 50 });
    expect(d.gradeDistribution.find((g) => g.grade === 'A').count).toBe(1);
  });

  it('teacher and student dashboards are role-specific', async () => {
    const t = await api().get('/api/v1/reports/dashboard').set(auth(fx.teacher.token));
    expect(t.body.data.totals).toMatchObject({ courses: 1, students: 2 });
    const s = await api().get('/api/v1/reports/dashboard').set(auth(fx.s1.token));
    expect(s.body.data.totals).toMatchObject({ courses: 1, attendancePercent: 100 });
    expect(s.body.data.recentResults).toHaveLength(1);
  });

  it('provides department, enrollment, attendance and examination reports with CSV export', async () => {
    const att = await api().get('/api/v1/reports/attendance').set(auth(fx.admin.token));
    expect(att.body.data[0]).toMatchObject({ sessions: 1, students: 2, averagePercent: 50, belowThreshold: 1 });
    const exams = await api().get('/api/v1/reports/examinations').set(auth(fx.admin.token));
    expect(exams.body.data[0]).toMatchObject({ passPercent: 50, averagePercent: 55 });
    for (const path of ['departments', 'enrollments', 'attendance', 'examinations']) {
      const csv = await api().get(`/api/v1/reports/${path}`).set(auth(fx.admin.token)).query({ format: 'csv' });
      expect(csv.status).toBe(200);
      expect(csv.headers['content-disposition']).toMatch(/attachment/);
    }
    const stats = await api().get('/api/v1/reports/students').set(auth(fx.admin.token));
    expect(stats.body.data.active).toBe(2);
  });

  it('records an audit trail visible to admins', async () => {
    const res = await api().get('/api/v1/audit-logs').set(auth(fx.admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((a) => a.action)).toEqual(expect.arrayContaining(['RESULTS_PUBLISHED', 'EXAM_CREATED']));
  });
});
