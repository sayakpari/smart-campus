import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { api } from './helpers.js';
import { User, Department, Teacher, Student, Semester, Setting, Course, CourseAssignment, Enrollment, Examination, Announcement } from '../src/models/index.js';
import {
  isLocalMongoUri, resolveSeedPasswords, getDemoMarker, DEFAULT_DEMO_PASSWORD, DEFAULT_ADMIN_PASSWORD, DEMO_EMAIL_DOMAIN,
} from '../src/seeds/demoGuards.js';
import { runDemoSeed } from '../src/seeds/runDemoSeed.js';

const LOCAL_URI = 'mongodb://127.0.0.1:27018/smart_campus?replicaSet=rs0';
const ATLAS_URI = 'mongodb+srv://cluster0.abcde.mongodb.net/smart_campus';
const DEMO = 'Demo@Test123';
const ADMIN = 'Admin@Test456';
const login = (email, password) => api().post('/api/v1/auth/login').send({ email, password });

describe('isLocalMongoUri', () => {
  it.each([
    ['mongodb://localhost:27017/x', true],
    ['mongodb://127.0.0.1:27018/x?replicaSet=rs0', true],
    ['mongodb://user:secret@localhost/x', true],
    ['mongodb://[::1]:27017/x', true],
    ['mongodb://localhost:27017,127.0.0.1:27018/x', true],
    [ATLAS_URI, false],
    ['mongodb://db.example.com:27017/x', false],
    ['mongodb://localhost:27017,db.example.com:27017/x', false],
    ['mongodb://localhost.evil.com/x', false],
    ['', false],
    ['not a uri', false],
  ])('%s -> %s', (uri, expected) => expect(isLocalMongoUri(uri)).toBe(expected));
});

describe('resolveSeedPasswords', () => {
  it('uses two different built-in defaults only for a local database', () => {
    const p = resolveSeedPasswords({}, { local: true });
    expect(p).toEqual({ demoPassword: DEFAULT_DEMO_PASSWORD, adminPassword: DEFAULT_ADMIN_PASSWORD });
    expect(p.demoPassword).not.toBe(p.adminPassword);
  });

  it('takes both passwords from the environment', () => {
    expect(resolveSeedPasswords({ SEED_DEMO_PASSWORD: DEMO, SEED_ADMIN_PASSWORD: ADMIN }, { local: false }))
      .toEqual({ demoPassword: DEMO, adminPassword: ADMIN });
  });

  it.each([
    ['missing passwords', {}],
    ['missing admin password', { SEED_DEMO_PASSWORD: DEMO }],
    ['default demo password', { SEED_DEMO_PASSWORD: DEFAULT_DEMO_PASSWORD, SEED_ADMIN_PASSWORD: ADMIN }],
    ['default admin password', { SEED_DEMO_PASSWORD: DEMO, SEED_ADMIN_PASSWORD: DEFAULT_ADMIN_PASSWORD }],
  ])('refuses a non-local database with %s', (_name, vars) => {
    expect(() => resolveSeedPasswords(vars, { local: false })).toThrow(/SEED_|default password/);
  });

  it('refuses the same password for admin and demo accounts, weak passwords and the old SEED_PASSWORD', () => {
    expect(() => resolveSeedPasswords({ SEED_DEMO_PASSWORD: DEMO, SEED_ADMIN_PASSWORD: DEMO }, { local: true })).toThrow(/different/);
    expect(() => resolveSeedPasswords({ SEED_DEMO_PASSWORD: 'short', SEED_ADMIN_PASSWORD: ADMIN }, { local: true })).toThrow(/too weak/);
    expect(() => resolveSeedPasswords({ SEED_PASSWORD: DEMO }, { local: true })).toThrow(/no longer used/);
  });

  it('never puts a password in an error message', () => {
    const secret = 'Leaky@Secret99';
    for (const vars of [{ SEED_DEMO_PASSWORD: secret, SEED_ADMIN_PASSWORD: secret }, { SEED_DEMO_PASSWORD: secret }]) {
      try { resolveSeedPasswords(vars, { local: false }); } catch (e) { expect(e.message).not.toContain(secret); }
    }
  });
});

describe('Demo seed and reset on a real database', () => {
  const vars = { SEED_DEMO_PASSWORD: DEMO, SEED_ADMIN_PASSWORD: ADMIN };

  it('refuses to reset a database that is not marked as a demo, and changes nothing', async () => {
    await Department.create({ code: 'KEEP', name: 'Real data' });
    await expect(runDemoSeed({ mode: 'reset', uri: LOCAL_URI, vars })).rejects.toThrow(/not marked as a demo/);
    expect(await Department.exists({ code: 'KEEP' })).toBeTruthy();
  });

  it('refuses to seed over existing unmarked users, and changes nothing', async () => {
    await User.create({ name: 'Real Person', email: 'real.person@test.edu', password: 'Real@Pass123', role: 'ADMIN' });
    await expect(runDemoSeed({ mode: 'seed', uri: LOCAL_URI, vars })).rejects.toThrow(/already has users/);
    expect(await User.exists({ email: 'real.person@test.edu' })).toBeTruthy();
  });

  it('refuses to seed a remote database with default passwords before touching it', async () => {
    await expect(runDemoSeed({ mode: 'seed', uri: ATLAS_URI, vars: {}, force: true })).rejects.toThrow(/SEED_DEMO_PASSWORD/);
    expect(await User.exists({ email: 'real.person@test.edu' })).toBeTruthy();
  });

  it('seeds fictional data with separate admin and demo passwords, and marks the database', async () => {
    const summary = await runDemoSeed({ mode: 'seed', uri: LOCAL_URI, vars, force: true });
    expect(summary.counts).toMatchObject({ departments: 4, teachers: 8, students: 40, courses: 24, enrollments: 120, attendance: 2880 });
    expect(await getDemoMarker(mongoose.connection.db)).toMatchObject({ isDemo: true });

    const emails = await User.distinct('email');
    expect(emails.every((e) => e.endsWith(`@${DEMO_EMAIL_DOMAIN}`))).toBe(true);
    const names = (await Teacher.find().select('fullName').lean()).map((t) => t.fullName).join(' ');
    for (const real of ['Turing', 'Hopper', 'Tesla', 'Curie', 'Drucker', 'Lovelace']) expect(names).not.toContain(real);

    expect((await login(summary.logins.admin, ADMIN)).status).toBe(200);
    expect((await login(summary.logins.admin, DEMO)).status).toBe(401);
    expect((await login(summary.logins.student, DEMO)).status).toBe(200);
    expect((await login(summary.logins.teachers[0].split(' ')[0], DEMO)).status).toBe(200);
  }, 120000);

  it('looks like a fictional Indian engineering college, with no real college or company names', async () => {
    expect((await Setting.findOne({ key: 'global' })).institutionName).toBe('Smart Campus Institute of Technology (Demo)');
    expect((await Department.distinct('code')).sort()).toEqual(['CSBS', 'CSE', 'ECE', 'IT']);
    expect((await Semester.distinct('name')).sort()).toEqual(['Even Semester', 'Odd Semester']);
    expect(await Course.distinct('title')).toEqual(expect.arrayContaining([
      'Data Structures', 'Database Management Systems', 'Operating Systems', 'Computer Networks', 'Software Engineering', 'Business Communication',
    ]));
    // The same demo logins as before.
    for (const handle of ['admin', 'priya.raman', 'student']) expect(await User.exists({ email: `${handle}@${DEMO_EMAIL_DOMAIN}` })).toBeTruthy();

    const everything = [];
    for (const M of [User, Department, Teacher, Student, Semester, Setting, Course, Examination, Announcement]) everything.push(await M.find().lean());
    const text = JSON.stringify(everything);
    expect(text).not.toMatch(/netaji|subhash|nsec\b/i);
    const announcements = JSON.stringify(everything.at(-1));
    expect(announcements).toMatch(/placement drive/i);
    expect(announcements).toMatch(/tech fest/i);
    expect(announcements).not.toMatch(/\b(tcs|tata|infosys|wipro|cognizant|accenture|capgemini|ibm|google|microsoft|amazon|deloitte|hcl)\b/i);
  });

  it('is consistent: students take the courses of their own department and semester, and every course has a teacher from it', async () => {
    const enrollments = await Enrollment.find().populate('student course').lean();
    expect(enrollments.every((e) => String(e.student.department) === String(e.course.department) && e.student.semester === e.course.semesterLevel)).toBe(true);
    expect((await Enrollment.distinct('student')).length).toBe(40);
    const assignments = await CourseAssignment.find().populate('teacher course').lean();
    expect(assignments).toHaveLength(24);
    expect(assignments.every((a) => String(a.teacher.department) === String(a.course.department))).toBe(true);

    // Past exams are in the past, on weekdays; the demo student and the demo teacher share a course.
    const exams = await Examination.find().lean();
    expect(exams.every((x) => (x.status === 'completed') === (x.examDate <= new Date()) && ![0, 6].includes(x.examDate.getUTCDay()))).toBe(true);
    const teacherUser = await User.findOne({ email: `priya.raman@${DEMO_EMAIL_DOMAIN}` });
    const studentUser = await User.findOne({ email: `student@${DEMO_EMAIL_DOMAIN}` });
    const taught = assignments.filter((a) => String(a.teacher.user) === String(teacherUser._id)).map((a) => a.course.code);
    const taken = enrollments.filter((e) => String(e.student.user) === String(studentUser._id)).map((e) => e.course.code);
    expect(taken.filter((c) => taught.includes(c))).toEqual(expect.arrayContaining(['CS301']));
  });

  it('demo:reset restores fresh demo data on a marked database', async () => {
    await Department.create({ code: 'JUNK', name: 'Visitor junk' });
    const summary = await runDemoSeed({ mode: 'reset', uri: LOCAL_URI, vars, isProduction: true });
    expect(summary.counts.students).toBe(40);
    expect(await Department.exists({ code: 'JUNK' })).toBeNull();
    expect(await getDemoMarker(mongoose.connection.db)).toMatchObject({ lastRun: 'reset' });
  }, 120000);

  it('the first-time seed still refuses NODE_ENV=production without --force', async () => {
    await expect(runDemoSeed({ mode: 'seed', uri: LOCAL_URI, vars, isProduction: true })).rejects.toThrow(/NODE_ENV=production/);
  });
});
