import request from 'supertest';
import { createApp } from '../src/app.js';
import { User, Department, Semester, Course, Teacher, Student, CourseAssignment, Enrollment } from '../src/models/index.js';
import { ROLES } from '../src/config/constants.js';

export const PASSWORD = 'Password@123';
export const app = createApp();
export const api = () => request(app);

let counter = 0;
export const uid = () => `${Date.now().toString(36)}${(counter += 1)}`.toUpperCase();

export async function login(email, password = PASSWORD) {
  const res = await api().post('/api/v1/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.accessToken;
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

export async function createAdmin() {
  const email = `admin${uid().toLowerCase()}@test.edu`;
  await User.create({ name: 'Admin User', email, password: PASSWORD, role: ROLES.ADMIN });
  return { email, token: await login(email) };
}

export async function createDepartment(overrides = {}) {
  return Department.create({ code: `D${uid().slice(-6)}`, name: 'Test Department', ...overrides });
}

export async function createSemester(overrides = {}) {
  const now = Date.now();
  return Semester.create({
    name: `Term ${uid()}`, academicYear: '2026-2027', startDate: new Date(now - 60 * 86400000), endDate: new Date(now + 60 * 86400000),
    isCurrent: true, status: 'active', ...overrides,
  });
}

export async function createCourse(department, overrides = {}) {
  return Course.create({ code: `C${uid().slice(-8)}`, title: 'Test Course', department: department._id, credits: 3, semesterLevel: 1, ...overrides });
}

export async function createTeacherDirect(department) {
  const email = `teacher${uid().toLowerCase()}@test.edu`;
  const user = await User.create({ name: 'Teacher User', email, password: PASSWORD, role: ROLES.TEACHER });
  const teacher = await Teacher.create({ user: user._id, employeeId: `E${uid().slice(-8)}`, fullName: 'Teacher User', department: department._id, joiningDate: new Date('2020-01-01') });
  return { teacher, user, email, token: await login(email) };
}

export async function createStudentDirect(department, overrides = {}) {
  const email = `student${uid().toLowerCase()}@test.edu`;
  const user = await User.create({ name: 'Student User', email, password: PASSWORD, role: ROLES.STUDENT });
  const student = await Student.create({
    user: user._id, studentId: `S${uid().slice(-8)}`, fullName: overrides.fullName || 'Student User', department: department._id,
    semester: 1, dateOfBirth: new Date('2004-05-05'), admissionDate: new Date('2024-08-01'), ...overrides,
  });
  return { student, user, email, token: await login(email) };
}

/** A complete academic fixture: department, semester, course, assigned teacher, two enrolled students. */
export async function createAcademicFixture() {
  const admin = await createAdmin();
  const department = await createDepartment();
  const semester = await createSemester();
  const course = await createCourse(department);
  const t = await createTeacherDirect(department);
  await CourseAssignment.create({ teacher: t.teacher._id, course: course._id, semester: semester._id });
  const s1 = await createStudentDirect(department, { fullName: 'Alice Student' });
  const s2 = await createStudentDirect(department, { fullName: 'Bob Student' });
  await Enrollment.insertMany([
    { student: s1.student._id, course: course._id, semester: semester._id },
    { student: s2.student._id, course: course._id, semester: semester._id },
  ]);
  return { admin, department, semester, course, teacher: t, s1, s2 };
}
