import { describe, it, expect, beforeAll } from 'vitest';
import {
  api, auth, createAdmin, createDepartment, createSemester, createCourse, createTeacherDirect, createStudentDirect,
} from './helpers.js';
import { CourseAssignment, Enrollment } from '../src/models/index.js';

/**
 * The same course taught by two teachers in two semesters:
 *   teacher A -> course in the PAST semester (old)
 *   teacher B -> course in the CURRENT semester (now)
 * Each teacher must see and change only their own semester, never the other one.
 */
const DAY = 86400000;
const day = (offset) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
const ids = (list) => list.map((x) => String(x._id));

describe('Teachers are limited by course AND semester', () => {
  let admin; let dept; let course; let oldSem; let nowSem; let tA; let tB; let sOld; let sNow; let sBoth;
  let examA; let examB; let recordB;

  const markAttendance = (token, semester, date, students) => api().post('/api/v1/attendance').set(auth(token)).send({
    course: String(course._id), semester: String(semester._id), date,
    records: students.map((s) => ({ student: String(s.student._id), status: 'present' })),
  });

  async function examWithMarks(token, semester, title, examDate, students) {
    const exam = (await api().post('/api/v1/examinations').set(auth(token)).send({
      title, course: String(course._id), semester: String(semester._id), examDate, totalMarks: 100, passingMarks: 40,
    })).body.data;
    const marks = await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(token))
      .send({ marks: students.map((s) => ({ student: String(s.student._id), marksObtained: 70 })) });
    expect(marks.status).toBe(200);
    expect((await api().post(`/api/v1/examinations/${exam._id}/publish`).set(auth(admin.token))).status).toBe(200);
    return exam;
  }

  beforeAll(async () => {
    admin = await createAdmin();
    dept = await createDepartment();
    course = await createCourse(dept);
    oldSem = await createSemester({ startDate: new Date(Date.now() - 400 * DAY), endDate: new Date(Date.now() - 200 * DAY), isCurrent: false, status: 'completed' });
    nowSem = await createSemester(); // current
    tA = await createTeacherDirect(dept);
    tB = await createTeacherDirect(dept);
    await CourseAssignment.create([
      { teacher: tA.teacher._id, course: course._id, semester: oldSem._id },
      { teacher: tB.teacher._id, course: course._id, semester: nowSem._id },
    ]);
    sOld = await createStudentDirect(dept, { fullName: 'Olivia Oldterm' });
    sNow = await createStudentDirect(dept, { fullName: 'Nina Nowterm' });
    sBoth = await createStudentDirect(dept, { fullName: 'Ravi Repeater' });
    await Enrollment.insertMany([
      { student: sOld.student._id, course: course._id, semester: oldSem._id },
      { student: sBoth.student._id, course: course._id, semester: oldSem._id },
      { student: sNow.student._id, course: course._id, semester: nowSem._id },
      { student: sBoth.student._id, course: course._id, semester: nowSem._id },
    ]);

    expect((await markAttendance(tA.token, oldSem, day(-300), [sOld, sBoth])).status).toBe(201);
    expect((await markAttendance(tB.token, nowSem, day(-1), [sNow, sBoth])).status).toBe(201);
    examA = await examWithMarks(tA.token, oldSem, 'Old Term Final', day(-250), [sOld, sBoth]);
    examB = await examWithMarks(tB.token, nowSem, 'Now Term Midterm', day(-1), [sNow, sBoth]);
    recordB = (await api().get('/api/v1/attendance').set(auth(tB.token))).body.data[0];
  });

  describe('reads', () => {
    it('attendance lists show only the teacher\'s own semester, with or without filters', async () => {
      const a = (await api().get('/api/v1/attendance').set(auth(tA.token))).body.data;
      expect(a).toHaveLength(2);
      expect(a.every((r) => String(r.semester) === String(oldSem._id))).toBe(true);
      const aByCourse = (await api().get('/api/v1/attendance').set(auth(tA.token)).query({ course: String(course._id) })).body.data;
      expect(aByCourse).toHaveLength(2);
      const b = (await api().get('/api/v1/attendance').set(auth(tB.token))).body.data;
      expect(b.every((r) => String(r.semester) === String(nowSem._id))).toBe(true);
    });

    it('asking for the other teacher\'s semester is forbidden or empty', async () => {
      const res = await api().get('/api/v1/attendance').set(auth(tA.token)).query({ course: String(course._id), semester: String(nowSem._id) });
      expect(res.status).toBe(403);
      const semOnly = await api().get('/api/v1/attendance').set(auth(tA.token)).query({ semester: String(nowSem._id) });
      expect(semOnly.status).toBe(200);
      expect(semOnly.body.data).toHaveLength(0);
    });

    it('exam lists, exam details and marks sheets are limited to the own semester', async () => {
      expect(ids((await api().get('/api/v1/examinations').set(auth(tA.token))).body.data)).toEqual([String(examA._id)]);
      expect(ids((await api().get('/api/v1/examinations').set(auth(tB.token))).body.data)).toEqual([String(examB._id)]);
      expect((await api().get(`/api/v1/examinations/${examB._id}`).set(auth(tA.token))).status).toBe(403);
      expect((await api().get(`/api/v1/examinations/${examB._id}/marks`).set(auth(tA.token))).status).toBe(403);
      expect((await api().get(`/api/v1/examinations/${examA._id}/marks`).set(auth(tA.token))).status).toBe(200);
    });

    it('result lists only contain results of the teacher\'s own exams', async () => {
      const a = (await api().get('/api/v1/results').set(auth(tA.token))).body.data;
      expect(a).toHaveLength(2);
      expect(a.every((r) => String(r.examination._id) === String(examA._id))).toBe(true);
      const filtered = (await api().get('/api/v1/results').set(auth(tA.token)).query({ course: String(course._id) })).body.data;
      expect(filtered).toHaveLength(2);
    });

    it('students only see exams of the semesters they are enrolled in', async () => {
      expect(ids((await api().get('/api/v1/examinations').set(auth(sOld.token))).body.data)).toEqual([String(examA._id)]);
      expect(ids((await api().get('/api/v1/examinations').set(auth(sNow.token))).body.data)).toEqual([String(examB._id)]);
    });
  });

  describe('writes', () => {
    it('a teacher cannot mark attendance, create exams or enter marks in the other semester', async () => {
      expect((await markAttendance(tA.token, nowSem, day(-2), [sNow])).status).toBe(403);
      const exam = await api().post('/api/v1/examinations').set(auth(tA.token)).send({
        title: 'Sneaky', course: String(course._id), semester: String(nowSem._id), examDate: day(5), totalMarks: 100, passingMarks: 40,
      });
      expect(exam.status).toBe(403);
      const marks = await api().post(`/api/v1/examinations/${examB._id}/marks`).set(auth(tA.token))
        .send({ marks: [{ student: String(sNow.student._id), marksObtained: 1 }] });
      expect(marks.status).toBe(403);
    });

    it('a teacher cannot correct attendance or request result corrections in the other semester', async () => {
      const fix = await api().patch(`/api/v1/attendance/${recordB._id}`).set(auth(tA.token)).send({ status: 'absent', reason: 'Not my class' });
      expect(fix.status).toBe(403);
      const resultB = (await api().get('/api/v1/results').set(auth(tB.token))).body.data[0];
      const corr = await api().post(`/api/v1/results/${resultB._id}/corrections`).set(auth(tA.token)).send({ newMarks: 10, reason: 'Not my exam' });
      expect(corr.status).toBe(403);
    });

    it('only the current semester\'s teacher can post a course announcement', async () => {
      const body = { title: 'Lab moved', body: 'Room 4', audience: 'course', course: String(course._id) };
      expect((await api().post('/api/v1/announcements').set(auth(tA.token)).send(body)).status).toBe(403);
      expect((await api().post('/api/v1/announcements').set(auth(tB.token)).send(body)).status).toBe(201);
    });
  });

  describe('summaries', () => {
    it('a course summary without a semester only covers the teacher\'s own semester', async () => {
      const s = (await api().get('/api/v1/attendance/summary').set(auth(tA.token)).query({ course: String(course._id) })).body.data;
      expect(s.totalSessions).toBe(1);
      expect(s.items.map((i) => i.student.fullName).sort()).toEqual(['Olivia Oldterm', 'Ravi Repeater']);
      const other = await api().get('/api/v1/attendance/summary').set(auth(tA.token)).query({ course: String(course._id), semester: String(nowSem._id) });
      expect(other.status).toBe(403);
    });

    it('student summaries are limited to students and semesters the teacher taught', async () => {
      expect((await api().get(`/api/v1/attendance/students/${sNow.student._id}/summary`).set(auth(tA.token))).status).toBe(403);
      const both = await api().get(`/api/v1/attendance/students/${sBoth.student._id}/summary`).set(auth(tA.token));
      expect(both.status).toBe(200);
      expect(both.body.data.overall.total).toBe(1); // only the old semester's session
    });
  });

  describe('reports and CSV exports', () => {
    it('the examination report only includes the teacher\'s own exams, even with a department filter', async () => {
      const titles = async (query) => (await api().get('/api/v1/reports/examinations').set(auth(tA.token)).query(query)).body.data.map((r) => r.title);
      expect(await titles({})).toEqual(['Old Term Final']);
      expect(await titles({ department: String(dept._id) })).toEqual(['Old Term Final']);
      expect(await titles({ semester: String(oldSem._id) })).toEqual(['Old Term Final']);
      expect((await api().get('/api/v1/reports/examinations').set(auth(tA.token)).query({ course: String(course._id), semester: String(nowSem._id) })).status).toBe(403);
      // Admins still see everything.
      const all = (await api().get('/api/v1/reports/examinations').set(auth(admin.token))).body.data.map((r) => r.title);
      expect(all.sort()).toEqual(['Now Term Midterm', 'Old Term Final']);
    });

    it('CSV exports never contain the other semester\'s data', async () => {
      const report = await api().get('/api/v1/reports/examinations').set(auth(tA.token)).query({ format: 'csv' });
      expect(report.status).toBe(200);
      expect(report.text).toContain('Old Term Final');
      expect(report.text).not.toContain('Now Term Midterm');

      const results = await api().get('/api/v1/results').set(auth(tA.token)).query({ format: 'csv' });
      expect(results.status).toBe(200);
      expect(results.text).toContain('Olivia Oldterm');
      expect(results.text).not.toContain('Nina Nowterm');

      const summary = await api().get('/api/v1/attendance/summary').set(auth(tA.token)).query({ course: String(course._id), format: 'csv' });
      expect(summary.status).toBe(200);
      expect(summary.text).toContain('Olivia Oldterm');
      expect(summary.text).not.toContain('Nina Nowterm');
    });

    it('dashboards only show the teacher\'s own exams', async () => {
      const a = (await api().get('/api/v1/reports/dashboard').set(auth(tA.token))).body.data;
      expect(a.examPerformance.map((e) => e.title)).toEqual(['Old Term Final']);
      const b = (await api().get('/api/v1/reports/dashboard').set(auth(tB.token))).body.data;
      expect(b.examPerformance.map((e) => e.title)).toEqual(['Now Term Midterm']);
      expect(b.totals).toMatchObject({ courses: 1, students: 2 });
    });
  });
});
