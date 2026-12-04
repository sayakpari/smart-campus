import { describe, it, expect, beforeAll } from 'vitest';
import { api, auth, createAdmin, createDepartment, uid, PASSWORD } from './helpers.js';
import { User, Student, Enrollment, AuditLog } from '../src/models/index.js';

const studentPayload = (department, overrides = {}) => ({
  fullName: 'Jane Doe',
  email: `jane${uid().toLowerCase()}@test.edu`,
  password: PASSWORD,
  studentId: `ST${uid().slice(-7)}`,
  phone: '+1 555 0100',
  dateOfBirth: '2004-02-10',
  gender: 'female',
  address: '1 Main St',
  department: String(department._id),
  semester: 2,
  admissionDate: '2025-08-01',
  ...overrides,
});

describe('Student management (CRUD)', () => {
  let admin; let dept; let created;
  beforeAll(async () => {
    admin = await createAdmin();
    dept = await createDepartment();
  });

  it('admin creates a student (user + profile)', async () => {
    const body = studentPayload(dept);
    const res = await api().post('/api/v1/students').set(auth(admin.token)).send(body);
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Student created successfully');
    created = res.body.data;
    expect(created).toMatchObject({ fullName: 'Jane Doe', studentId: body.studentId, semester: 2 });
    expect(created.user.email).toBe(body.email);
    const user = await User.findById(created.user._id).lean();
    expect(user.role).toBe('STUDENT');
    expect(await AuditLog.exists({ action: 'STUDENT_CREATED', entityId: created._id })).toBeTruthy();
    // The new student can log in.
    expect((await api().post('/api/v1/auth/login').send({ email: body.email, password: PASSWORD })).status).toBe(200);
  });

  it('rejects invalid data', async () => {
    const res = await api().post('/api/v1/students').set(auth(admin.token)).send(studentPayload(dept, { email: 'bad', semester: 0, password: 'weak' }));
    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['body.email', 'body.semester', 'body.password']));
  });

  it('rejects unknown fields such as role escalation attempts', async () => {
    const res = await api().post('/api/v1/students').set(auth(admin.token)).send({ ...studentPayload(dept), role: 'ADMIN' });
    expect(res.status).toBe(400);
  });

  it('enforces unique email and student ID without leaving partial records', async () => {
    const countBefore = await User.countDocuments();
    const dupEmail = await api().post('/api/v1/students').set(auth(admin.token)).send(studentPayload(dept, { email: created.user.email }));
    expect(dupEmail.status).toBe(409);
    const dupId = await api().post('/api/v1/students').set(auth(admin.token)).send(studentPayload(dept, { studentId: created.studentId }));
    expect(dupId.status).toBe(409);
    expect(await User.countDocuments()).toBe(countBefore);
  });

  it('lists with search, filter and pagination', async () => {
    for (let i = 0; i < 3; i += 1) {
      await api().post('/api/v1/students').set(auth(admin.token)).send(studentPayload(dept, { fullName: `Zed Searchable ${i}`, semester: 4 }));
    }
    const page = await api().get('/api/v1/students').set(auth(admin.token)).query({ limit: 2, page: 1 });
    expect(page.status).toBe(200);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta).toMatchObject({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const search = await api().get('/api/v1/students').set(auth(admin.token)).query({ search: 'searchable' });
    expect(search.body.data).toHaveLength(3);
    const byId = await api().get('/api/v1/students').set(auth(admin.token)).query({ search: created.studentId });
    expect(byId.body.data).toHaveLength(1);
    const bySem = await api().get('/api/v1/students').set(auth(admin.token)).query({ semester: 4, department: String(dept._id) });
    expect(bySem.body.data).toHaveLength(3);
  });

  it('search input is regex-escaped', async () => {
    const res = await api().get('/api/v1/students').set(auth(admin.token)).query({ search: '.*(' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('views and updates a student, keeping the user record in sync', async () => {
    const get = await api().get(`/api/v1/students/${created._id}`).set(auth(admin.token));
    expect(get.status).toBe(200);
    expect(get.body.data.enrollments).toEqual([]);
    const newEmail = `renamed${uid().toLowerCase()}@test.edu`;
    const upd = await api().patch(`/api/v1/students/${created._id}`).set(auth(admin.token)).send({ fullName: 'Jane Renamed', email: newEmail, semester: 3 });
    expect(upd.status).toBe(200);
    expect(upd.body.data).toMatchObject({ fullName: 'Jane Renamed', semester: 3 });
    const user = await User.findById(created.user._id).lean();
    expect(user).toMatchObject({ name: 'Jane Renamed', email: newEmail });
    created.user.email = newEmail;
  });

  it('deactivates and reactivates the account', async () => {
    const off = await api().patch(`/api/v1/students/${created._id}/status`).set(auth(admin.token)).send({ isActive: false });
    expect(off.status).toBe(200);
    expect(off.body.data.user.isActive).toBe(false);
    expect((await api().post('/api/v1/auth/login').send({ email: created.user.email, password: PASSWORD })).status).toBe(403);
    const on = await api().patch(`/api/v1/students/${created._id}/status`).set(auth(admin.token)).send({ isActive: true });
    expect(on.body.data.user.isActive).toBe(true);
  });

  it('archives a student atomically (deactivates and withdraws enrollments) and restores', async () => {
    await Enrollment.create({ student: created._id, course: dept._id, semester: dept._id }); // placeholder ids are fine for this check
    const res = await api().patch(`/api/v1/students/${created._id}/archive`).set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.isArchived).toBe(true);
    expect((await User.findById(created.user._id)).isActive).toBe(false);
    expect((await Enrollment.findOne({ student: created._id })).status).toBe('withdrawn');
    const list = await api().get('/api/v1/students').set(auth(admin.token)).query({ archived: 'true' });
    expect(list.body.data.map((s) => s._id)).toContain(created._id);
    const restore = await api().patch(`/api/v1/students/${created._id}/restore`).set(auth(admin.token));
    expect(restore.body.data.isArchived).toBe(false);
  });

  it('student can view and update only allowed fields of own profile', async () => {
    const token = (await api().post('/api/v1/auth/login').send({ email: created.user.email, password: PASSWORD })).body.data.accessToken;
    const me = await api().get('/api/v1/students/me').set(auth(token));
    expect(me.status).toBe(200);
    expect(me.body.data._id).toBe(created._id);
    const ok = await api().patch('/api/v1/students/me').set(auth(token)).send({ phone: '+1 555 9999' });
    expect(ok.status).toBe(200);
    const forbidden = await api().patch('/api/v1/students/me').set(auth(token)).send({ semester: 8 });
    expect(forbidden.status).toBe(400);
    expect((await Student.findById(created._id)).semester).toBe(3);
  });
});

describe('Teacher management (CRUD)', () => {
  let admin; let dept; let teacher;
  beforeAll(async () => {
    admin = await createAdmin();
    dept = await createDepartment();
  });

  const payload = (overrides = {}) => ({
    fullName: 'Dr. Ada Lovelace', email: `ada${uid().toLowerCase()}@test.edu`, password: PASSWORD,
    employeeId: `EMP${uid().slice(-6)}`, department: String(dept._id), designation: 'Professor', joiningDate: '2019-06-01', ...overrides,
  });

  it('admin creates a teacher', async () => {
    const res = await api().post('/api/v1/teachers').set(auth(admin.token)).send(payload());
    expect(res.status).toBe(201);
    teacher = res.body.data;
    expect(teacher).toMatchObject({ fullName: 'Dr. Ada Lovelace', designation: 'Professor' });
  });

  it('enforces unique employee ID', async () => {
    const res = await api().post('/api/v1/teachers').set(auth(admin.token)).send(payload({ employeeId: teacher.employeeId }));
    expect(res.status).toBe(409);
  });

  it('lists, searches and gets teacher details', async () => {
    const list = await api().get('/api/v1/teachers').set(auth(admin.token)).query({ search: 'lovelace' });
    expect(list.body.data).toHaveLength(1);
    const one = await api().get(`/api/v1/teachers/${teacher._id}`).set(auth(admin.token));
    expect(one.body.data.assignments).toEqual([]);
  });

  it('updates a teacher and can set them as department head', async () => {
    const upd = await api().patch(`/api/v1/teachers/${teacher._id}`).set(auth(admin.token)).send({ designation: 'Dean' });
    expect(upd.body.data.designation).toBe('Dean');
    const head = await api().patch(`/api/v1/departments/${dept._id}`).set(auth(admin.token)).send({ head: teacher._id });
    expect(head.status).toBe(200);
    expect(String(head.body.data.head)).toBe(teacher._id);
  });

  it('archiving a teacher removes them as department head', async () => {
    const res = await api().patch(`/api/v1/teachers/${teacher._id}/archive`).set(auth(admin.token));
    expect(res.status).toBe(200);
    const d = await api().get(`/api/v1/departments/${dept._id}`).set(auth(admin.token));
    expect(d.body.data.head).toBeNull();
  });

  it('teacher self-profile endpoints are role-restricted', async () => {
    const t2 = await api().post('/api/v1/teachers').set(auth(admin.token)).send(payload());
    const token = (await api().post('/api/v1/auth/login').send({ email: t2.body.data.user.email, password: PASSWORD })).body.data.accessToken;
    expect((await api().get('/api/v1/teachers/me').set(auth(token))).status).toBe(200);
    expect((await api().get('/api/v1/students/me').set(auth(token))).status).toBe(403);
  });
});
