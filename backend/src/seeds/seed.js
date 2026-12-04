/**
 * Development / demo data seed. WIPES the target database first.
 * Refuses to run when NODE_ENV=production unless --force is passed explicitly.
 *
 *   npm run seed
 *
 * All seeded accounts share the password in SEED_PASSWORD (default "Password@123").
 */
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  User, Department, Student, Teacher, Semester, Course, CourseAssignment, Enrollment, Attendance,
  Examination, Result, Announcement, Notification, Setting, AuditLog,
} from '../models/index.js';
import { calculateGrade } from '../services/settings.service.js';
import { DEFAULT_GRADE_SCALE, ROLES } from '../config/constants.js';
import { toUtcDay, todayUtc } from '../utils/date.js';

const PASSWORD = process.env.SEED_PASSWORD || 'Password@123';
const DAY = 86400000;

// Deterministic pseudo-random generator so the seed is reproducible.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const FIRST = ['Aarav', 'Diya', 'Rohan', 'Ananya', 'Kabir', 'Isha', 'Vihaan', 'Meera', 'Arjun', 'Saanvi', 'Liam', 'Emma', 'Noah', 'Olivia', 'Ethan', 'Sophia', 'Lucas', 'Mia', 'Omar', 'Layla', 'Chen', 'Yuki', 'Mateo', 'Zara'];
const LAST = ['Sharma', 'Patel', 'Gupta', 'Reddy', 'Iyer', 'Das', 'Khan', 'Smith', 'Johnson', 'Brown', 'Garcia', 'Martin', 'Lee', 'Wang', 'Silva', 'Haddad'];

async function main() {
  if (env.isProduction && !process.argv.includes('--force')) {
    throw new Error('Refusing to wipe and seed a production database. Use `npm run seed:admin` to provision an admin.');
  }
  await connectDB(env.MONGODB_URI);
  console.log('Clearing collections...');
  await Promise.all([User, Department, Student, Teacher, Semester, Course, CourseAssignment, Enrollment, Attendance, Examination, Result, Announcement, Notification, Setting, AuditLog].map((M) => M.deleteMany({})));
  await Promise.all([User, Department, Student, Teacher, Semester, Course, CourseAssignment, Enrollment, Attendance, Examination, Result, Announcement, Notification, Setting].map((M) => M.syncIndexes()));

  await Setting.create({ key: 'global', institutionName: 'Smart Campus University', gradeScale: DEFAULT_GRADE_SCALE.map((g) => ({ ...g })) });

  const admin = await User.create({ name: 'System Administrator', email: 'admin@smartcampus.edu', password: PASSWORD, role: ROLES.ADMIN });

  const departments = await Department.insertMany([
    { code: 'CSE', name: 'Computer Science & Engineering', description: 'Software, systems and theory of computation.' },
    { code: 'ECE', name: 'Electronics & Communication', description: 'Circuits, signals and communication systems.' },
    { code: 'ME', name: 'Mechanical Engineering', description: 'Design, manufacturing and thermal sciences.' },
    { code: 'BBA', name: 'Business Administration', description: 'Management, finance and marketing.' },
  ]);
  const [cse, ece, me, bba] = departments;

  // Semesters: previous (completed) and current (active, contains today).
  const today = todayUtc();
  const current = await Semester.create({
    name: 'Fall', academicYear: `${today.getUTCFullYear()}-${today.getUTCFullYear() + 1}`,
    startDate: new Date(today.getTime() - 75 * DAY), endDate: new Date(today.getTime() + 45 * DAY), isCurrent: true, status: 'active',
  });
  await Semester.create({
    name: 'Spring', academicYear: `${today.getUTCFullYear() - 1}-${today.getUTCFullYear()}`,
    startDate: new Date(today.getTime() - 260 * DAY), endDate: new Date(today.getTime() - 110 * DAY), status: 'completed',
  });
  await Semester.create({
    name: 'Spring', academicYear: `${today.getUTCFullYear()}-${today.getUTCFullYear() + 1}`,
    startDate: new Date(today.getTime() + 60 * DAY), endDate: new Date(today.getTime() + 200 * DAY), status: 'upcoming',
  });

  // Teachers
  const teacherSpecs = [
    ['Dr. Priya Raman', 'priya.raman', 'EMP001', cse, 'Professor'],
    ['Dr. Alan Turing', 'alan.turing', 'EMP002', cse, 'Associate Professor'],
    ['Prof. Grace Hopper', 'grace.hopper', 'EMP003', cse, 'Assistant Professor'],
    ['Dr. Nikola Tesla', 'nikola.tesla', 'EMP004', ece, 'Professor'],
    ['Dr. Marie Curie', 'marie.curie', 'EMP005', me, 'Associate Professor'],
    ['Prof. Peter Drucker', 'peter.drucker', 'EMP006', bba, 'Professor'],
  ];
  const teachers = [];
  for (const [name, handle, emp, dept, designation] of teacherSpecs) {
    const u = await User.create({ name, email: `${handle}@smartcampus.edu`, password: PASSWORD, role: ROLES.TEACHER });
    teachers.push(await Teacher.create({
      user: u._id, employeeId: emp, fullName: name, department: dept._id, designation,
      qualification: 'PhD', phone: `+1 555 01${emp.slice(-2)}`, joiningDate: new Date('2018-07-01'),
    }));
  }
  await Department.updateOne({ _id: cse._id }, { head: teachers[0]._id });
  await Department.updateOne({ _id: ece._id }, { head: teachers[3]._id });
  await Department.updateOne({ _id: me._id }, { head: teachers[4]._id });
  await Department.updateOne({ _id: bba._id }, { head: teachers[5]._id });

  // Courses
  const courseSpecs = [
    ['CS101', 'Programming Fundamentals', cse, 4, 1, 0],
    ['CS102', 'Discrete Mathematics', cse, 3, 1, 1],
    ['CS201', 'Data Structures', cse, 4, 3, 1],
    ['CS202', 'Database Systems', cse, 3, 3, 2],
    ['CS301', 'Operating Systems', cse, 4, 5, 0],
    ['EC101', 'Basic Electronics', ece, 4, 1, 3],
    ['EC201', 'Signals & Systems', ece, 3, 3, 3],
    ['ME101', 'Engineering Mechanics', me, 4, 1, 4],
    ['ME201', 'Thermodynamics', me, 3, 3, 4],
    ['BA101', 'Principles of Management', bba, 3, 1, 5],
    ['BA201', 'Financial Accounting', bba, 3, 3, 5],
  ];
  const courses = [];
  for (const [code, title, dept, credits, level, tIdx] of courseSpecs) {
    const c = await Course.create({ code, title, department: dept._id, credits, semesterLevel: level, description: `${title} - core course offered by ${dept.name}.` });
    courses.push(c);
    await CourseAssignment.create({ teacher: teachers[tIdx]._id, course: c._id, semester: current._id, assignedBy: admin._id });
  }

  // Students: 40 spread across departments and semester levels 1/3/5.
  const students = [];
  const deptCodes = { [cse._id]: 'CS', [ece._id]: 'EC', [me._id]: 'ME', [bba._id]: 'BA' };
  for (let i = 1; i <= 40; i += 1) {
    const dept = i <= 16 ? cse : i <= 26 ? ece : i <= 33 ? me : bba;
    const level = [1, 3, 5][i % 3];
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7) % LAST.length];
    const fullName = `${first} ${last}`;
    const email = i === 1 ? 'student@smartcampus.edu' : `${first.toLowerCase()}.${last.toLowerCase()}${i}@smartcampus.edu`;
    const u = await User.create({ name: fullName, email, password: PASSWORD, role: ROLES.STUDENT, createdAt: new Date(today.getTime() - (40 - i) * DAY) });
    students.push(await Student.create({
      user: u._id, studentId: `${deptCodes[dept._id]}${String(2020 + level).slice(-2)}${String(i).padStart(3, '0')}`,
      fullName, phone: `+1 555 1${String(i).padStart(3, '0')}`, dateOfBirth: new Date(2000 + (i % 6), i % 12, (i % 27) + 1),
      gender: pick(['male', 'female', 'other', null]), address: `${100 + i} Campus Road`, department: dept._id, semester: level,
      admissionDate: new Date(today.getTime() - (level * 180 + 30) * DAY),
    }));
  }
  // Make the demo student easy to find and show in CSE semester 3.
  await Student.updateOne({ _id: students[0]._id }, { semester: 3 });
  students[0].semester = 3;

  // Enrollments: each student in every eligible course of their department (level <= own semester, max 4).
  const enrollments = [];
  for (const s of students) {
    const eligible = courses.filter((c) => String(c.department) === String(s.department) && c.semesterLevel <= s.semester).slice(0, 4);
    for (const c of eligible) enrollments.push({ student: s._id, course: c._id, semester: current._id, enrolledBy: admin._id });
  }
  await Enrollment.insertMany(enrollments);

  // Attendance: last 24 weekdays for every course.
  const sessionDates = [];
  for (let d = 1; sessionDates.length < 24; d += 1) {
    const date = toUtcDay(new Date(today.getTime() - d * DAY));
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) sessionDates.push(date);
  }
  const attendanceDocs = [];
  for (const c of courses) {
    const teacher = teachers[courseSpecs.find((cs) => cs[0] === c.code)[5]];
    const enrolled = enrollments.filter((e) => String(e.course) === String(c._id));
    for (const date of sessionDates) {
      for (const e of enrolled) {
        const r = rand();
        attendanceDocs.push({
          student: e.student, course: c._id, semester: current._id, teacher: teacher._id, date,
          status: r < 0.8 ? 'present' : r < 0.9 ? 'late' : 'absent', markedBy: teacher.user,
        });
      }
    }
  }
  await Attendance.insertMany(attendanceDocs);

  // Examinations: published midterm for every course, plus an unpublished quiz with marks and an upcoming final.
  const { gradeScale } = (await Setting.findOne({ key: 'global' }).lean());
  for (const c of courses) {
    const teacher = teachers[courseSpecs.find((cs) => cs[0] === c.code)[5]];
    const enrolled = enrollments.filter((e) => String(e.course) === String(c._id));
    const midterm = await Examination.create({
      title: 'Midterm Examination', type: 'midterm', course: c._id, semester: current._id, examDate: new Date(today.getTime() - 30 * DAY),
      totalMarks: 100, passingMarks: 40, status: 'completed', isPublished: true, publishedAt: new Date(today.getTime() - 20 * DAY), publishedBy: admin._id, createdBy: teacher.user,
    });
    const quiz = await Examination.create({
      title: 'Quiz 2', type: 'quiz', course: c._id, semester: current._id, examDate: new Date(today.getTime() - 5 * DAY),
      totalMarks: 20, passingMarks: 8, status: 'completed', createdBy: teacher.user,
    });
    await Examination.create({
      title: 'Final Examination', type: 'final', course: c._id, semester: current._id, examDate: new Date(today.getTime() + 30 * DAY),
      totalMarks: 100, passingMarks: 40, status: 'scheduled', createdBy: admin._id,
    });
    const results = [];
    for (const e of enrolled) {
      const m = Math.round(25 + rand() * 75);
      results.push({ examination: midterm._id, student: e.student, course: c._id, marksObtained: m, ...calculateGrade(m, 100, 40, gradeScale), isPublished: true, enteredBy: teacher.user });
      const q = Math.round(4 + rand() * 16);
      results.push({ examination: quiz._id, student: e.student, course: c._id, marksObtained: q, ...calculateGrade(q, 20, 8, gradeScale), isPublished: false, enteredBy: teacher.user });
    }
    await Result.insertMany(results);
  }

  await Announcement.insertMany([
    { title: 'Welcome to the Fall semester', body: 'Classes begin as per the published timetable. Please check your enrolled courses on the portal.', audience: 'all', priority: 'important', publishAt: new Date(today.getTime() - 70 * DAY), createdBy: admin._id },
    { title: 'Final examination schedule released', body: 'The final examination schedule is now available under Examinations. Plan your preparation accordingly.', audience: 'students', priority: 'urgent', publishAt: new Date(today.getTime() - 2 * DAY), createdBy: admin._id },
    { title: 'Faculty meeting on Friday', body: 'All faculty members are requested to attend the academic council meeting on Friday at 3 PM.', audience: 'teachers', publishAt: new Date(today.getTime() - 1 * DAY), createdBy: admin._id },
    { title: 'CSE project expo', body: 'The CSE department project expo will be held next month. Register your teams with the department office.', audience: 'department', department: cse._id, publishAt: new Date(today.getTime() - 3 * DAY), createdBy: admin._id },
    { title: 'Data Structures: extra lab session', body: 'An extra lab session for CS201 is scheduled for Saturday 10 AM in Lab 3.', audience: 'course', course: courses[2]._id, publishAt: new Date(today.getTime() - 1 * DAY), createdBy: teachers[1].user },
  ]);

  await Notification.insertMany([
    { user: students[0].user, type: 'result', title: 'Result published', message: 'Midterm Examination results are now available.', link: '/student/results' },
    { user: students[0].user, type: 'announcement', title: 'New announcement: Final examination schedule released', message: 'The final examination schedule is now available.', link: '/announcements' },
    { user: teachers[0].user, type: 'system', title: 'New course assignment', message: 'You have been assigned to CS101 - Programming Fundamentals.', link: '/teacher/courses' },
  ]);

  console.log('\nSeed complete:');
  console.log(`  departments: ${departments.length}, teachers: ${teachers.length}, students: ${students.length}, courses: ${courses.length}`);
  console.log(`  enrollments: ${enrollments.length}, attendance records: ${attendanceDocs.length}`);
  console.log('\nDevelopment logins (password for all: ' + PASSWORD + '):');
  console.log('  ADMIN    admin@smartcampus.edu');
  console.log('  TEACHER  priya.raman@smartcampus.edu  (CS101)');
  console.log('  TEACHER  alan.turing@smartcampus.edu  (CS102, CS201)');
  console.log('  STUDENT  student@smartcampus.edu\n');
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(`[seed] ${err.stack || err.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
