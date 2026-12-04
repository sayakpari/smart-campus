import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAdmin, createDepartment, createSemester, createCourse, createStudentDirect, createTeacherDirect } from './helpers.js';
import { Semester } from '../src/models/index.js';

describe('Departments', () => {
  let admin;
  beforeAll(async () => { admin = await createAdmin(); });

  it('creates, lists, updates and validates departments', async () => {
    const res = await api().post('/api/v1/departments').set(auth(admin.token)).send({ code: 'phy', name: 'Physics' });
    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe('PHY');
    expect((await api().post('/api/v1/departments').set(auth(admin.token)).send({ code: 'PHY', name: 'Dup' })).status).toBe(409);
    expect((await api().post('/api/v1/departments').set(auth(admin.token)).send({ code: '!', name: '' })).status).toBe(400);
    const list = await api().get('/api/v1/departments').set(auth(admin.token)).query({ search: 'phys' });
    expect(list.body.data[0].counts).toEqual({ students: 0, teachers: 0, courses: 0 });
    const upd = await api().patch(`/api/v1/departments/${res.body.data._id}`).set(auth(admin.token)).send({ description: 'Physical sciences' });
    expect(upd.body.data.description).toBe('Physical sciences');
  });

  it('prevents deleting departments with dependents and allows deactivation', async () => {
    const dept = await createDepartment();
    await createCourse(dept);
    const del = await api().delete(`/api/v1/departments/${dept._id}`).set(auth(admin.token));
    expect(del.status).toBe(409);
    const deact = await api().patch(`/api/v1/departments/${dept._id}/status`).set(auth(admin.token)).send({ status: 'inactive' });
    expect(deact.body.data.status).toBe('inactive');
    // Inactive departments cannot receive new courses.
    const c = await api().post('/api/v1/courses').set(auth(admin.token)).send({ code: 'NEW101', title: 'New', department: String(dept._id), credits: 3, semesterLevel: 1 });
    expect(c.status).toBe(400);
    const empty = await createDepartment();
    expect((await api().delete(`/api/v1/departments/${empty._id}`).set(auth(admin.token))).status).toBe(200);
  });
});

describe('Semesters', () => {
  let admin;
  beforeAll(async () => { admin = await createAdmin(); });

  it('only one semester is current at a time', async () => {
    const a = await api().post('/api/v1/semesters').set(auth(admin.token)).send({ name: 'Fall', academicYear: '2030-2031', startDate: '2030-08-01', endDate: '2030-12-20', isCurrent: true });
    const b = await api().post('/api/v1/semesters').set(auth(admin.token)).send({ name: 'Spring', academicYear: '2030-2031', startDate: '2031-01-10', endDate: '2031-05-20' });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    await api().patch(`/api/v1/semesters/${b.body.data._id}/current`).set(auth(admin.token));
    expect(await Semester.countDocuments({ isCurrent: true })).toBe(1);
    expect((await Semester.findById(b.body.data._id)).isCurrent).toBe(true);
  });

  it('validates date order and academic year format', async () => {
    const res = await api().post('/api/v1/semesters').set(auth(admin.token)).send({ name: 'Bad', academicYear: '2030', startDate: '2030-08-01', endDate: '2030-01-01' });
    expect(res.status).toBe(400);
  });
});

describe('Courses and assignments', () => {
  let admin; let dept; let course; let semester; let teacher;
  beforeAll(async () => {
    admin = await createAdmin();
    dept = await createDepartment();
    semester = await createSemester();
    teacher = await createTeacherDirect(dept);
  });

  it('creates and updates a course', async () => {
    const res = await api().post('/api/v1/courses').set(auth(admin.token)).send({ code: 'cs500', title: 'Advanced Algorithms', department: String(dept._id), credits: 4, semesterLevel: 5 });
    expect(res.status).toBe(201);
    course = res.body.data;
    expect(course.code).toBe('CS500');
    expect(course.department.code).toBe(dept.code);
    expect((await api().post('/api/v1/courses').set(auth(admin.token)).send({ code: 'CS500', title: 'Dup', department: String(dept._id), credits: 4, semesterLevel: 5 })).status).toBe(409);
    expect((await api().post('/api/v1/courses').set(auth(admin.token)).send({ code: 'CS501', title: 'Bad credits', department: String(dept._id), credits: 50, semesterLevel: 5 })).status).toBe(400);
    const upd = await api().patch(`/api/v1/courses/${course._id}`).set(auth(admin.token)).send({ credits: 3 });
    expect(upd.body.data.credits).toBe(3);
  });

  it('assigns a teacher, prevents duplicate assignment, and shows assigned course to the teacher', async () => {
    const res = await api().post('/api/v1/course-assignments').set(auth(admin.token)).send({ teacher: String(teacher.teacher._id), course: course._id, semester: String(semester._id) });
    expect(res.status).toBe(201);
    const dup = await api().post('/api/v1/course-assignments').set(auth(admin.token)).send({ teacher: String(teacher.teacher._id), course: course._id, semester: String(semester._id) });
    expect(dup.status).toBe(409);
    const mine = await api().get('/api/v1/teachers/me/courses').set(auth(teacher.token));
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0].course.code).toBe('CS500');
    const list = await api().get('/api/v1/courses').set(auth(teacher.token));
    expect(list.body.data.map((c) => c.code)).toEqual(['CS500']);
  });

  it('does not delete a course with assignments', async () => {
    expect((await api().delete(`/api/v1/courses/${course._id}`).set(auth(admin.token))).status).toBe(409);
  });

  it('filters courses by department and level', async () => {
    const res = await api().get('/api/v1/courses').set(auth(admin.token)).query({ department: String(dept._id), semesterLevel: 5 });
    expect(res.body.data).toHaveLength(1);
  });

  it('student list of courses is empty before enrollment', async () => {
    const s = await createStudentDirect(dept);
    expect((await api().get('/api/v1/courses').set(auth(s.token))).body.data).toHaveLength(0);
  });
});
