/**
 * Fictional demo data for Smart Campus. WIPES every application collection on the current connection.
 * Do not call directly: use `npm run seed` or `npm run demo:reset`, which apply the safety rules in demoGuards.js.
 * It looks like an Indian engineering college, but the college, all people, emails (reserved .example domain)
 * and phone numbers (Indian numbers never start with 0) are made up. Do not add real people or companies.
 */
import {
  User, Department, Student, Teacher, Semester, Course, CourseAssignment, Enrollment, Attendance,
  Examination, Result, Announcement, Notification, Setting, AuditLog,
} from '../models/index.js';
import { calculateGrade } from '../services/settings.service.js';
import { DEFAULT_GRADE_SCALE, ROLES } from '../config/constants.js';
import { toUtcDay, todayUtc } from '../utils/date.js';
import { DEMO_EMAIL_DOMAIN } from './demoGuards.js';

const at = (handle) => `${handle}@${DEMO_EMAIL_DOMAIN}`;
const DAY = 86400000;

// Deterministic pseudo-random generator so the seed is reproducible.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export const DEMO_INSTITUTION = 'Smart Campus Institute of Technology (Demo)';

const DEPARTMENTS = [
  ['CSBS', 'Computer Science & Business Systems', 'Computer science combined with management and business skills.'],
  ['CSE', 'Computer Science & Engineering', 'Programming, systems and software engineering.'],
  ['IT', 'Information Technology', 'Networks, web technologies and information security.'],
  ['ECE', 'Electronics & Communication Engineering', 'Circuits, signals and communication systems.'],
];

// [name, email handle, department, designation, qualification, joining year]. The first of each department is its head.
const TEACHERS = [
  ['Dr. Priya Raman', 'priya.raman', 'CSE', 'Professor', 'PhD', 2014],
  ['Dr. Arun Mehta', 'arun.mehta', 'CSE', 'Associate Professor', 'PhD', 2016],
  ['Dr. Sharmila Bhowmick', 'sharmila.bhowmick', 'CSBS', 'Associate Professor', 'PhD', 2017],
  ['Prof. Nilanjan Kundu', 'nilanjan.kundu', 'CSBS', 'Assistant Professor', 'MBA', 2020],
  ['Dr. Debjani Sarkar', 'debjani.sarkar', 'IT', 'Professor', 'PhD', 2013],
  ['Prof. Vivek Tiwari', 'vivek.tiwari', 'IT', 'Assistant Professor', 'M.Tech', 2021],
  ['Dr. Kavita Nambiar', 'kavita.nambiar', 'ECE', 'Professor', 'PhD', 2012],
  ['Prof. Subrata Maity', 'subrata.maity', 'ECE', 'Assistant Professor', 'M.Tech', 2019],
];

// [code, title, department, credits, B.Tech semester, teacher handle]
const COURSES = [
  ['CS301', 'Data Structures', 'CSE', 4, 3, 'priya.raman'],
  ['CS302', 'Computer Organisation & Architecture', 'CSE', 4, 3, 'arun.mehta'],
  ['CS303', 'Discrete Mathematics', 'CSE', 3, 3, 'priya.raman'],
  ['CS501', 'Operating Systems', 'CSE', 4, 5, 'priya.raman'],
  ['CS502', 'Database Management Systems', 'CSE', 4, 5, 'arun.mehta'],
  ['CS503', 'Software Engineering', 'CSE', 3, 5, 'arun.mehta'],
  ['CB301', 'Object Oriented Programming', 'CSBS', 4, 3, 'sharmila.bhowmick'],
  ['CB302', 'Business Communication', 'CSBS', 2, 3, 'nilanjan.kundu'],
  ['CB303', 'Fundamentals of Economics', 'CSBS', 3, 3, 'nilanjan.kundu'],
  ['CB501', 'Design & Analysis of Algorithms', 'CSBS', 4, 5, 'sharmila.bhowmick'],
  ['CB502', 'Machine Learning Basics', 'CSBS', 3, 5, 'sharmila.bhowmick'],
  ['CB503', 'Financial Management', 'CSBS', 3, 5, 'nilanjan.kundu'],
  ['IT301', 'Java Programming', 'IT', 4, 3, 'vivek.tiwari'],
  ['IT302', 'Digital Logic Design', 'IT', 3, 3, 'debjani.sarkar'],
  ['IT303', 'Probability & Statistics', 'IT', 3, 3, 'vivek.tiwari'],
  ['IT501', 'Computer Networks', 'IT', 4, 5, 'debjani.sarkar'],
  ['IT502', 'Web Technologies', 'IT', 3, 5, 'vivek.tiwari'],
  ['IT503', 'Information Security', 'IT', 3, 5, 'debjani.sarkar'],
  ['EC301', 'Electronic Devices & Circuits', 'ECE', 4, 3, 'kavita.nambiar'],
  ['EC302', 'Signals & Systems', 'ECE', 4, 3, 'subrata.maity'],
  ['EC303', 'Network Theory', 'ECE', 3, 3, 'subrata.maity'],
  ['EC501', 'Digital Signal Processing', 'ECE', 4, 5, 'kavita.nambiar'],
  ['EC502', 'Microprocessors & Microcontrollers', 'ECE', 4, 5, 'subrata.maity'],
  ['EC503', 'Analog Communication', 'ECE', 3, 5, 'kavita.nambiar'],
];

// Names per department: the first half is in semester 3, the second half in semester 5.
// The first CSE student is the public demo login.
const STUDENTS = {
  CSE: [
    ['Diya Chakladar', 'female'], ['Aniket Bhunia', 'male'], ['Sreya Samaddar', 'female'], ['Rohit Kushwaha', 'male'], ['Tanmoy Pramanik', 'male'], ['Ishita Bagchi', 'female'], ['Farhan Mollick', 'male'],
    ['Ritika Saraf', 'female'], ['Soham Karmakar', 'male'], ['Pallavi Jaiswal', 'female'], ['Abhirup Sengupta', 'male'], ['Megha Tudu', 'female'], ['Nikhil Agrahari', 'male'], ['Oindrila Haldar', 'female'],
  ],
  CSBS: [
    ['Aritra Bhaduri', 'male'], ['Sneha Poddar', 'female'], ['Kunal Rathi', 'male'], ['Moumita Dhara', 'female'], ['Yash Khaitan', 'male'],
    ['Anwesha Lahiri', 'female'], ['Debanjan Mondal', 'male'], ['Riya Bajoria', 'female'], ['Sagnik Panja', 'male'], ['Zoya Ansari', 'female'],
  ],
  IT: [
    ['Ankur Shaw', 'male'], ['Poulami Santra', 'female'], ['Harsh Vardhan Ojha', 'male'], ['Trisha Kanjilal', 'female'],
    ['Subhajit Bera', 'male'], ['Neha Lakra', 'female'], ['Aditya Purkait', 'male'], ['Shreyasi Dolui', 'female'],
  ],
  ECE: [
    ['Arnab Khamrui', 'male'], ['Swastika Adak', 'female'], ['Manish Prajapati', 'male'], ['Tania Khatun', 'female'],
    ['Sayantan Ghorai', 'male'], ['Kriti Bhardwaj', 'female'], ['Rahul Hembram', 'male'], ['Ankita Maji', 'female'],
  ],
};
const STUDENT_ID_PREFIX = { CSE: 'CS', CSBS: 'CB', IT: 'IT', ECE: 'EC' };

/** Returns a summary with counts and the demo login emails (never passwords). */
export async function seedDemoData({ adminPassword, demoPassword }) {
  seed = 42; // reproducible on every run, including repeated resets in one process
  await Promise.all([User, Department, Student, Teacher, Semester, Course, CourseAssignment, Enrollment, Attendance, Examination, Result, Announcement, Notification, Setting, AuditLog].map((M) => M.deleteMany({})));
  await Promise.all([User, Department, Student, Teacher, Semester, Course, CourseAssignment, Enrollment, Attendance, Examination, Result, Announcement, Notification, Setting].map((M) => M.syncIndexes()));

  await Setting.create({ key: 'global', institutionName: DEMO_INSTITUTION, gradeScale: DEFAULT_GRADE_SCALE.map((g) => ({ ...g })) });

  const admin = await User.create({ name: 'System Administrator', email: at('admin'), password: adminPassword, role: ROLES.ADMIN });

  const departments = await Department.insertMany(DEPARTMENTS.map(([code, name, description]) => ({ code, name, description })));
  const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));

  // Semesters: previous (completed), current (active, contains today) and next. The academic year starts in July.
  const today = todayUtc();
  const daysFromToday = (n) => new Date(today.getTime() + n * DAY);
  /** Same, but a weekend moves to the next Monday. */
  const workday = (n) => {
    const d = daysFromToday(n);
    return new Date(d.getTime() + ({ 0: 1, 6: 2 }[d.getUTCDay()] ?? 0) * DAY);
  };
  const startYear = today.getUTCFullYear() - (today.getUTCMonth() < 6 ? 1 : 0);
  const academicYear = `${startYear}-${startYear + 1}`;
  const [current] = await Semester.create([
    { name: 'Odd Semester', academicYear, startDate: daysFromToday(-75), endDate: daysFromToday(55), isCurrent: true, status: 'active' },
    { name: 'Even Semester', academicYear: `${startYear - 1}-${startYear}`, startDate: daysFromToday(-260), endDate: daysFromToday(-110), status: 'completed' },
    { name: 'Even Semester', academicYear, startDate: daysFromToday(70), endDate: daysFromToday(210), status: 'upcoming' },
  ]);

  // Teachers
  const teachers = {};
  for (const [i, [name, handle, dept, designation, qualification, joined]] of TEACHERS.entries()) {
    const u = await User.create({ name, email: at(handle), password: demoPassword, role: ROLES.TEACHER });
    teachers[handle] = await Teacher.create({
      user: u._id, employeeId: `EMP${String(i + 1).padStart(3, '0')}`, fullName: name, department: deptByCode[dept]._id, designation,
      qualification, phone: `+91 00000 02${String(i + 1).padStart(3, '0')}`, joiningDate: new Date(Date.UTC(joined, 6, 1)),
    });
  }
  for (const d of departments) {
    const head = TEACHERS.find((t) => t[2] === d.code)[1];
    await Department.updateOne({ _id: d._id }, { head: teachers[head]._id });
  }

  // Courses, each taught by one teacher this semester
  const courses = await Course.insertMany(COURSES.map(([code, title, dept, credits, semesterLevel]) => ({
    code, title, department: deptByCode[dept]._id, credits, semesterLevel, description: `${title} - B.Tech semester ${semesterLevel} course of the ${dept} department.`,
  })));
  const courseByCode = Object.fromEntries(courses.map((c) => [c.code, c]));
  const teacherOf = Object.fromEntries(COURSES.map(([code, , , , , handle]) => [code, teachers[handle]]));
  await CourseAssignment.insertMany(courses.map((c) => ({ teacher: teacherOf[c.code]._id, course: c._id, semester: current._id, assignedBy: admin._id })));

  // Students. `ability` and `attendance` keep each student's marks and attendance consistent across courses.
  const students = [];
  const habits = new Map();
  const total = Object.values(STUDENTS).flat().length;
  for (const [dept, names] of Object.entries(STUDENTS)) {
    for (const [i, [fullName, gender]] of names.entries()) {
      const n = students.length + 1;
      const semester = i < names.length / 2 ? 3 : 5;
      const admissionYear = startYear - (semester - 1) / 2;
      const isDemoLogin = n === 1;
      const email = isDemoLogin ? at('student') : at(`${fullName.toLowerCase().replace(/ /g, '.')}${n}`);
      const u = await User.create({ name: fullName, email, password: demoPassword, role: ROLES.STUDENT, createdAt: daysFromToday(n - total) });
      const student = await Student.create({
        user: u._id, studentId: `${STUDENT_ID_PREFIX[dept]}${String(admissionYear).slice(-2)}${String(n).padStart(3, '0')}`,
        fullName, phone: `+91 00000 01${String(n).padStart(3, '0')}`, dateOfBirth: new Date(Date.UTC(admissionYear - 18, n % 6, (n % 27) + 1)),
        gender, address: `${100 + n} Demo Lane, Kolkata`, department: deptByCode[dept]._id, semester, admissionDate: new Date(Date.UTC(admissionYear, 7, 1)),
      });
      habits.set(String(student._id), isDemoLogin ? { ability: 0.78, attendance: 0.88 } : { ability: 0.4 + rand() * 0.5, attendance: 0.62 + rand() * 0.35 });
      students.push(student);
    }
  }

  // Enrollments: every course of the student's own department and semester.
  const enrollments = students.flatMap((s) => courses
    .filter((c) => String(c.department) === String(s.department) && c.semesterLevel === s.semester)
    .map((c) => ({ student: s._id, course: c._id, semester: current._id, enrolledBy: admin._id })));
  await Enrollment.insertMany(enrollments);
  const enrolledIn = (c) => enrollments.filter((e) => String(e.course) === String(c._id));

  // Attendance: last 24 weekdays for every course.
  const sessionDates = [];
  for (let d = 1; sessionDates.length < 24; d += 1) {
    const date = toUtcDay(daysFromToday(-d));
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) sessionDates.push(date);
  }
  const attendanceDocs = [];
  for (const c of courses) {
    const teacher = teacherOf[c.code];
    for (const date of sessionDates) {
      for (const e of enrolledIn(c)) {
        const attends = rand() < habits.get(String(e.student)).attendance;
        const late = rand() < 0.08;
        attendanceDocs.push({
          student: e.student, course: c._id, semester: current._id, teacher: teacher._id, date,
          status: !attends ? 'absent' : late ? 'late' : 'present', markedBy: teacher.user,
        });
      }
    }
  }
  await Attendance.insertMany(attendanceDocs);

  // Exams of every course: two with published results, one waiting for the admin to publish, and the end semester exam ahead.
  const { gradeScale } = (await Setting.findOne({ key: 'global' }).lean());
  const examDocs = [];
  for (const c of courses) {
    const base = { course: c._id, semester: current._id, createdBy: teacherOf[c.code].user };
    // Courses of the same class have their exams on different days.
    const slot = (Number(c.code.slice(-1)) - 1) * 2;
    const published = (n) => ({ status: 'completed', isPublished: true, publishedAt: daysFromToday(n), publishedBy: admin._id });
    examDocs.push(
      { ...base, title: 'Internal Exam 1', type: 'midterm', examDate: workday(-45 + slot), totalMarks: 30, passingMarks: 12, ...published(-32) },
      { ...base, title: 'Assignment 1', type: 'assignment', examDate: workday(-28 + slot), totalMarks: 20, passingMarks: 8, ...published(-18) },
      { ...base, title: 'Internal Exam 2', type: 'midterm', examDate: workday(-12 + slot), totalMarks: 30, passingMarks: 12, status: 'completed' },
      { ...base, title: 'End Semester Examination', type: 'final', examDate: workday(30 + slot), totalMarks: 70, passingMarks: 28, status: 'scheduled', createdBy: admin._id },
    );
  }
  const exams = await Examination.insertMany(examDocs);
  const results = [];
  for (const exam of exams.filter((x) => x.status === 'completed')) {
    for (const e of enrolledIn({ _id: exam.course })) {
      const share = clamp(habits.get(String(e.student)).ability + (rand() - 0.5) * 0.24, 0.1, 0.98);
      const marksObtained = Math.round(share * exam.totalMarks);
      results.push({
        examination: exam._id, student: e.student, course: exam.course, marksObtained, ...calculateGrade(marksObtained, exam.totalMarks, exam.passingMarks, gradeScale),
        isPublished: exam.isPublished, enteredBy: exam.createdBy,
      });
    }
  }
  await Result.insertMany(results);

  await Announcement.insertMany([
    { title: 'Welcome to the Odd Semester', body: 'Classes run as per the published routine. Please check your enrolled courses on the portal and report any mistake to your department office.', audience: 'all', publishAt: daysFromToday(-70), createdBy: admin._id },
    { title: 'End semester exam schedule released', body: 'The end semester examination dates are now available under Examinations. Students need at least 75% attendance, so please check yours.', audience: 'students', priority: 'urgent', publishAt: daysFromToday(-2), createdBy: admin._id },
    { title: 'Campus placement drive: registration open', body: 'A placement drive for 5th semester students will be held next month: online aptitude test, coding round and interview. Update your resume and register with the Training & Placement Cell. Company details will be shared with registered students.', audience: 'students', priority: 'important', publishAt: daysFromToday(-4), createdBy: admin._id },
    { title: 'Annual tech fest: call for teams', body: 'Coding contest, robotics, project expo and a 24-hour hackathon. Form a team of 2 to 4 students and register at the student activity desk. Volunteers are welcome.', audience: 'all', publishAt: daysFromToday(-6), createdBy: admin._id },
    { title: 'Submit Internal Exam 2 marks', body: 'All faculty members are requested to finish entering the Internal Exam 2 marks this week, so that results can be published on time.', audience: 'teachers', priority: 'important', publishAt: daysFromToday(-1), createdBy: admin._id },
    { title: 'CSE mini project reviews', body: 'Mini project reviews will be held next week. Bring your project report and a working demo.', audience: 'department', department: deptByCode.CSE._id, publishAt: daysFromToday(-3), createdBy: admin._id },
    { title: 'Data Structures: extra lab session', body: 'An extra CS301 lab on trees and graphs will be held on Saturday at 11 AM in Lab 2.', audience: 'course', course: courseByCode.CS301._id, publishAt: daysFromToday(-1), createdBy: teachers['priya.raman'].user },
  ].map((a) => ({ ...a, notifyStatus: 'done' }))); // sample data must not notify anyone

  await Notification.insertMany([
    { user: students[0].user, type: 'result', title: 'Result published', message: 'Results for Internal Exam 1 (CS301) are now available.', link: '/student/results' },
    { user: students[0].user, type: 'announcement', title: 'New announcement: End semester exam schedule released', message: 'The end semester examination dates are now available under Examinations.', link: '/announcements' },
    { user: teachers['priya.raman'].user, type: 'system', title: 'New course assignment', message: 'You have been assigned to CS301 - Data Structures.', link: '/teacher/courses' },
  ]);

  const codesOf = (handle) => COURSES.filter((c) => c[5] === handle).map((c) => c[0]).join(', ');
  return {
    counts: { departments: departments.length, teachers: TEACHERS.length, students: students.length, courses: courses.length, enrollments: enrollments.length, attendance: attendanceDocs.length },
    logins: {
      admin: at('admin'),
      teachers: ['priya.raman', 'arun.mehta'].map((h) => `${at(h)} (${codesOf(h)})`),
      student: at('student'),
    },
  };
}
