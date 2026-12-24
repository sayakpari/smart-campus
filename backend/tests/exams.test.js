import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAcademicFixture, createTeacherDirect, createStudentDirect } from './helpers.js';
import { Result, Setting } from '../src/models/index.js';
import { calculateGrade, attendancePercent } from '../src/services/settings.service.js';
import { DEFAULT_GRADE_SCALE } from '../src/config/constants.js';

describe('Grade calculation (unit)', () => {
  it('maps percentages to configurable grades and forces F below pass marks', () => {
    expect(calculateGrade(95, 100, 40, DEFAULT_GRADE_SCALE)).toMatchObject({ grade: 'A+', isPass: true, percentage: 95 });
    expect(calculateGrade(40, 100, 40, DEFAULT_GRADE_SCALE)).toMatchObject({ grade: 'D', isPass: true });
    expect(calculateGrade(45, 100, 50, DEFAULT_GRADE_SCALE)).toMatchObject({ grade: 'F', isPass: false });
    const custom = [{ grade: 'P', minPercent: 50, gradePoint: 1 }, { grade: 'X', minPercent: 0, gradePoint: 0 }];
    expect(calculateGrade(12, 20, 10, custom).grade).toBe('P');
  });

  it('computes attendance percentage', () => {
    expect(attendancePercent({ present: 3, late: 1, absent: 0 })).toBe(100);
    expect(attendancePercent({ present: 3, late: 1, absent: 0 }, false)).toBe(75);
    expect(attendancePercent({})).toBeNull();
  });
});

describe('Examinations and results', () => {
  let fx; let exam;
  beforeAll(async () => { fx = await createAcademicFixture(); });

  const examBody = (overrides = {}) => ({
    title: 'Midterm', type: 'midterm', course: String(fx.course._id), semester: String(fx.semester._id),
    examDate: new Date(Date.now() - 86400000).toISOString(), totalMarks: 50, passingMarks: 20, ...overrides,
  });

  it('assigned teacher creates an examination; validation applies', async () => {
    const bad = await api().post('/api/v1/examinations').set(auth(fx.teacher.token)).send(examBody({ passingMarks: 60 }));
    expect(bad.status).toBe(400);
    const res = await api().post('/api/v1/examinations').set(auth(fx.teacher.token)).send(examBody());
    expect(res.status).toBe(201);
    exam = res.body.data;
    const other = await createTeacherDirect(fx.department);
    expect((await api().post('/api/v1/examinations').set(auth(other.token)).send(examBody())).status).toBe(403);
  });

  it('students can see the examination but not unpublished marks', async () => {
    const list = await api().get('/api/v1/examinations').set(auth(fx.s1.token));
    expect(list.body.data.map((e) => e._id)).toContain(exam._id);
    expect((await api().get(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.s1.token))).status).toBe(403);
  });

  it('rejects marks before the examination date, accepts them on the day', async () => {
    const future = (await api().post('/api/v1/examinations').set(auth(fx.teacher.token))
      .send(examBody({ title: 'Future final', examDate: new Date(Date.now() + 5 * 86400000).toISOString() }))).body.data;
    const early = await api().post(`/api/v1/examinations/${future._id}/marks`).set(auth(fx.teacher.token))
      .send({ marks: [{ student: String(fx.s1.student._id), marksObtained: 30 }] });
    expect(early.status).toBe(400);
    expect(early.body.message).toMatch(/on or after the examination date/);
    expect(await Result.countDocuments({ examination: future._id })).toBe(0);
    const today = (await api().post('/api/v1/examinations').set(auth(fx.teacher.token))
      .send(examBody({ title: 'Today quiz', examDate: new Date().toISOString() }))).body.data;
    const onDay = await api().post(`/api/v1/examinations/${today._id}/marks`).set(auth(fx.teacher.token))
      .send({ marks: [{ student: String(fx.s1.student._id), marksObtained: 30 }] });
    expect(onDay.status).toBe(200);
  });

  it('rejects marks above total, negative marks and non-enrolled students', async () => {
    const over = await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token))
      .send({ marks: [{ student: String(fx.s1.student._id), marksObtained: 51 }] });
    expect(over.status).toBe(400);
    const neg = await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token))
      .send({ marks: [{ student: String(fx.s1.student._id), marksObtained: -1 }] });
    expect(neg.status).toBe(400);
    const outsider = await createStudentDirect(fx.department);
    const stranger = await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token))
      .send({ marks: [{ student: String(outsider.student._id), marksObtained: 10 }] });
    expect(stranger.status).toBe(400);
  });

  it('only the assigned teacher can enter marks', async () => {
    const other = await createTeacherDirect(fx.department);
    const payload = { marks: [{ student: String(fx.s1.student._id), marksObtained: 40 }] };
    expect((await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(other.token)).send(payload)).status).toBe(403);
    expect((await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.admin.token)).send(payload)).status).toBe(403);
  });

  it('teacher enters marks; grades are calculated', async () => {
    const res = await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token)).send({
      marks: [
        { student: String(fx.s1.student._id), marksObtained: 46 },
        { student: String(fx.s2.student._id), marksObtained: 12 },
      ],
    });
    expect(res.status).toBe(200);
    const r1 = await Result.findOne({ examination: exam._id, student: fx.s1.student._id }).lean();
    expect(r1).toMatchObject({ marksObtained: 46, percentage: 92, grade: 'A+', isPass: true, isPublished: false });
    const r2 = await Result.findOne({ examination: exam._id, student: fx.s2.student._id }).lean();
    expect(r2).toMatchObject({ grade: 'F', isPass: false });
    // Re-entering updates instead of duplicating.
    await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token)).send({ marks: [{ student: String(fx.s1.student._id), marksObtained: 45 }] });
    expect(await Result.countDocuments({ examination: exam._id })).toBe(2);
  });

  it('results stay hidden from students until published', async () => {
    const res = await api().get('/api/v1/results').set(auth(fx.s1.token));
    expect(res.body.data).toHaveLength(0);
    const mine = await api().get('/api/v1/results/me').set(auth(fx.s1.token));
    expect(mine.body.data.summary.total).toBe(0);
  });

  it('total marks cannot change after marks are entered', async () => {
    const res = await api().patch(`/api/v1/examinations/${exam._id}`).set(auth(fx.teacher.token)).send({ totalMarks: 40 });
    expect(res.status).toBe(400);
  });

  it('only admins publish results; publishing flips all results and notifies', async () => {
    expect((await api().post(`/api/v1/examinations/${exam._id}/publish`).set(auth(fx.teacher.token))).status).toBe(403);
    const res = await api().post(`/api/v1/examinations/${exam._id}/publish`).set(auth(fx.admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.isPublished).toBe(true);
    expect(await Result.countDocuments({ examination: exam._id, isPublished: true })).toBe(2);
    expect((await api().post(`/api/v1/examinations/${exam._id}/publish`).set(auth(fx.admin.token))).status).toBe(400);
  });

  it('students see only their own published results', async () => {
    const res = await api().get('/api/v1/results').set(auth(fx.s1.token)).query({ student: String(fx.s2.student._id) });
    expect(res.body.data).toHaveLength(1);
    expect(String(res.body.data[0].student._id)).toBe(String(fx.s1.student._id));
    const mine = await api().get('/api/v1/results/me').set(auth(fx.s1.token));
    expect(mine.body.data.summary.total).toBe(1);
    expect(mine.body.data.courses[0].results[0]).toMatchObject({ marksObtained: 45, grade: 'A+' });
  });

  it('published results cannot be edited directly; corrections go through approval', async () => {
    const direct = await api().post(`/api/v1/examinations/${exam._id}/marks`).set(auth(fx.teacher.token)).send({ marks: [{ student: String(fx.s2.student._id), marksObtained: 30 }] });
    expect(direct.status).toBe(400);

    const result = await Result.findOne({ examination: exam._id, student: fx.s2.student._id });
    const req = await api().post(`/api/v1/results/${result._id}/corrections`).set(auth(fx.teacher.token)).send({ newMarks: 25, reason: 'Re-evaluation of question 3' });
    expect(req.status).toBe(201);
    expect((await Result.findById(result._id)).marksObtained).toBe(12); // unchanged until approved
    const dup = await api().post(`/api/v1/results/${result._id}/corrections`).set(auth(fx.teacher.token)).send({ newMarks: 26, reason: 'Another request' });
    expect(dup.status).toBe(409);

    const correctionId = (await Result.findById(result._id)).corrections[0]._id;
    expect((await api().patch(`/api/v1/results/${result._id}/corrections/${correctionId}`).set(auth(fx.teacher.token)).send({ decision: 'approved' })).status).toBe(403);
    const approve = await api().patch(`/api/v1/results/${result._id}/corrections/${correctionId}`).set(auth(fx.admin.token)).send({ decision: 'approved', reviewNote: 'Verified' });
    expect(approve.status).toBe(200);
    const after = await Result.findById(result._id).lean();
    expect(after).toMatchObject({ marksObtained: 25, isPass: true, grade: 'C' });
    expect(after.corrections[0]).toMatchObject({ status: 'approved', previousMarks: 12, newMarks: 25 });
  });

  it('uses the configurable grade scale from settings', async () => {
    const res = await api().put('/api/v1/settings').set(auth(fx.admin.token)).send({
      gradeScale: [{ grade: 'PASS', minPercent: 40, gradePoint: 5 }, { grade: 'FAIL', minPercent: 0, gradePoint: 0 }],
    });
    expect(res.status).toBe(200);
    const exam2 = (await api().post('/api/v1/examinations').set(auth(fx.teacher.token)).send(examBody({ title: 'Quiz' }))).body.data;
    await api().post(`/api/v1/examinations/${exam2._id}/marks`).set(auth(fx.teacher.token)).send({ marks: [{ student: String(fx.s1.student._id), marksObtained: 30 }] });
    expect((await Result.findOne({ examination: exam2._id })).grade).toBe('PASS');
    const invalid = await api().put('/api/v1/settings').set(auth(fx.admin.token)).send({ gradeScale: [{ grade: 'A', minPercent: 50, gradePoint: 5 }, { grade: 'B', minPercent: 50, gradePoint: 4 }] });
    expect(invalid.status).toBe(400);
    await Setting.deleteMany({});
  });

  it('exports results as CSV', async () => {
    const res = await api().get('/api/v1/results').set(auth(fx.admin.token)).query({ examination: exam._id, format: 'csv' });
    expect(res.status).toBe(200);
    expect(res.text.split('\r\n')).toHaveLength(3);
  });
});
