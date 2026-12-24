import mongoose from 'mongoose';
import {
  Student, Teacher, Department, Course, Enrollment, Attendance, Examination, Result, Announcement, CourseAssignment, Notification,
} from '../models/index.js';
import { getCurrentSemester, teacherPairs, pairsFilter, withScope } from './access.service.js';
import { getSettings, attendancePercent } from './settings.service.js';
import { getStudentSummary } from './attendance.service.js';
import { getFeed } from './announcement.service.js';
import { getMyResults } from './exam.service.js';
import { todayUtc } from '../utils/date.js';

const oid = (v) => new mongoose.Types.ObjectId(String(v));

async function attendanceTotals(match = {}) {
  const rows = await Attendance.aggregate([{ $match: match }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
  const t = { present: 0, absent: 0, late: 0 };
  rows.forEach((r) => { t[r._id] = r.n; });
  return t;
}

export async function departmentStats() {
  const [departments, students, teachers, courses] = await Promise.all([
    Department.find().select('code name status').sort({ name: 1 }).lean(),
    Student.aggregate([{ $match: { isArchived: false } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
    Teacher.aggregate([{ $match: { isArchived: false } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
    Course.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
  ]);
  const m = (a) => Object.fromEntries(a.map((r) => [String(r._id), r.n]));
  const [sm, tm, cm] = [m(students), m(teachers), m(courses)];
  return departments.map((d) => ({
    _id: d._id, code: d.code, name: d.name, status: d.status,
    students: sm[d._id] || 0, teachers: tm[d._id] || 0, courses: cm[d._id] || 0,
  }));
}

export async function enrollmentStats({ semester, department } = {}) {
  const sem = semester || (await getCurrentSemester())?._id;
  const match = { status: 'enrolled' };
  if (sem) match.semester = oid(sem);
  const pipeline = [
    { $match: match },
    { $group: { _id: '$course', enrolled: { $sum: 1 } } },
    { $lookup: { from: 'courses', localField: '_id', foreignField: '_id', as: 'course' } },
    { $unwind: '$course' },
  ];
  if (department) pipeline.push({ $match: { 'course.department': oid(department) } });
  pipeline.push(
    { $lookup: { from: 'departments', localField: 'course.department', foreignField: '_id', as: 'dept' } },
    { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 0, courseId: '$_id', code: '$course.code', title: '$course.title', department: '$dept.code', enrolled: 1 } },
    { $sort: { enrolled: -1, code: 1 } },
  );
  return Enrollment.aggregate(pipeline);
}

export async function attendanceReport({ semester, course, department } = {}) {
  const settings = await getSettings();
  const match = {};
  if (semester) match.semester = oid(semester);
  if (course) match.course = oid(course);
  const rows = await Attendance.aggregate([
    { $match: match },
    {
      $group: {
        _id: { course: '$course', student: '$student' },
        present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
        late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
      },
    },
  ]);
  const sessions = await Attendance.aggregate([{ $match: match }, { $group: { _id: { course: '$course', date: '$date' } } }, { $group: { _id: '$_id.course', n: { $sum: 1 } } }]);
  const courseFilter = { _id: { $in: [...new Set(rows.map((r) => String(r._id.course)))] } };
  if (department) courseFilter.department = department;
  const courses = await Course.find(courseFilter).select('code title department').populate('department', 'code').lean();
  const sessionMap = Object.fromEntries(sessions.map((s) => [String(s._id), s.n]));
  return courses
    .map((c) => {
      const cr = rows.filter((r) => String(r._id.course) === String(c._id));
      const totals = cr.reduce((t, r) => ({ present: t.present + r.present, absent: t.absent + r.absent, late: t.late + r.late }), { present: 0, absent: 0, late: 0 });
      const percents = cr.map((r) => attendancePercent(r, settings.lateCountsAsPresent));
      return {
        courseId: c._id, code: c.code, title: c.title, department: c.department?.code,
        sessions: sessionMap[String(c._id)] || 0, students: cr.length, ...totals,
        averagePercent: attendancePercent(totals, settings.lateCountsAsPresent),
        belowThreshold: percents.filter((p) => p !== null && p < settings.minAttendancePercent).length,
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** `scope` (optional) is an extra filter, e.g. a teacher's course + semester pairs; it is always applied on top of the query. */
export async function examinationReport({ semester, course, department } = {}, scope) {
  const filter = { isPublished: true };
  if (semester) filter.semester = semester;
  if (course) filter.course = course;
  if (department) withScope(filter, { course: { $in: await Course.distinct('_id', { department }) } });
  if (scope) withScope(filter, scope);
  const exams = await Examination.find(filter).populate('course', 'code title').sort({ examDate: -1 }).limit(200).lean();
  const stats = await Result.aggregate([
    { $match: { examination: { $in: exams.map((e) => e._id) } } },
    {
      $group: {
        _id: '$examination', count: { $sum: 1 }, passed: { $sum: { $cond: ['$isPass', 1, 0] } },
        avgPercent: { $avg: '$percentage' }, maxPercent: { $max: '$percentage' }, minPercent: { $min: '$percentage' },
      },
    },
  ]);
  const sm = new Map(stats.map((s) => [String(s._id), s]));
  return exams.map((e) => {
    const s = sm.get(String(e._id)) || { count: 0, passed: 0 };
    return {
      examId: e._id, title: e.title, type: e.type, course: e.course?.code, examDate: e.examDate,
      students: s.count, passed: s.passed, failed: s.count - s.passed,
      passPercent: s.count ? Math.round((s.passed / s.count) * 10000) / 100 : null,
      averagePercent: s.avgPercent != null ? Math.round(s.avgPercent * 100) / 100 : null,
      highestPercent: s.maxPercent ?? null, lowestPercent: s.minPercent ?? null,
    };
  });
}

export async function gradeDistribution(match = {}) {
  const rows = await Result.aggregate([{ $match: { isPublished: true, ...match } }, { $group: { _id: '$grade', count: { $sum: 1 } } }]);
  const { gradeScale } = await getSettings();
  return [...gradeScale].sort((a, b) => b.minPercent - a.minPercent).map((g) => ({ grade: g.grade, count: rows.find((r) => r._id === g.grade)?.count || 0 }));
}

export async function adminDashboard() {
  const current = await getCurrentSemester();
  const [totalStudents, totalTeachers, totalDepartments, totalCourses, totalEnrollments, attendance, recentStudents, recentAnnouncements, departments, enrollments, grades, exams] =
    await Promise.all([
      Student.countDocuments({ isArchived: false }),
      Teacher.countDocuments({ isArchived: false }),
      Department.countDocuments({ status: 'active' }),
      Course.countDocuments({ isActive: true }),
      Enrollment.countDocuments({ status: 'enrolled', ...(current ? { semester: current._id } : {}) }),
      attendanceTotals(current ? { semester: current._id } : {}),
      Student.find({ isArchived: false }).sort({ createdAt: -1 }).limit(5).populate('department', 'code').select('fullName studentId semester createdAt department').lean(),
      Announcement.find({ isArchived: false }).sort({ publishAt: -1 }).limit(5).populate('createdBy', 'name').select('title audience priority publishAt createdBy').lean(),
      departmentStats(),
      enrollmentStats({}),
      gradeDistribution(),
      examinationReport({}),
    ]);
  const settings = await getSettings();
  return {
    currentSemester: current,
    totals: { students: totalStudents, teachers: totalTeachers, departments: totalDepartments, courses: totalCourses, enrollments: totalEnrollments },
    attendance: { ...attendance, total: attendance.present + attendance.absent + attendance.late, percentage: attendancePercent(attendance, settings.lateCountsAsPresent) },
    recentStudents,
    recentAnnouncements,
    departments,
    courseEnrollments: enrollments.slice(0, 10),
    gradeDistribution: grades,
    examPerformance: exams.slice(0, 8).reverse(),
  };
}

export async function teacherDashboard(user) {
  const current = await getCurrentSemester();
  const assignments = await CourseAssignment.find({ teacher: user.profileId, ...(current ? { semester: current._id } : {}) })
    .populate('course', 'code title').lean();
  const pairs = assignments.map((a) => ({ course: a.course._id, semester: a.semester }));
  // Same course in another semester may belong to another teacher: always match course AND semester.
  const scope = pairsFilter(pairs);
  const today = todayUtc();
  const [studentIds, upcomingExams, pendingMarks, markedToday, feed, unread] = await Promise.all([
    pairs.length ? Enrollment.distinct('student', withScope({ status: 'enrolled' }, scope)) : [],
    Examination.find(withScope({ examDate: { $gte: today }, status: 'scheduled' }, scope)).populate('course', 'code').sort({ examDate: 1 }).limit(5).lean(),
    Examination.find(withScope({ examDate: { $lt: new Date() }, isPublished: false, status: { $ne: 'cancelled' } }, scope)).populate('course', 'code').sort({ examDate: -1 }).limit(5).lean(),
    Attendance.distinct('course', withScope({ date: today }, scope)),
    getFeed(user, { skip: 0, limit: 5 }),
    Notification.countDocuments({ user: user.id, isRead: false }),
  ]);
  const settings = await getSettings();
  const perCourse = await Promise.all(
    assignments.map(async (a) => {
      const t = await attendanceTotals({ course: a.course._id, semester: a.semester });
      const enrolled = await Enrollment.countDocuments({ course: a.course._id, semester: a.semester, status: 'enrolled' });
      return { courseId: a.course._id, code: a.course.code, title: a.course.title, enrolled, attendancePercent: attendancePercent(t, settings.lateCountsAsPresent) ?? 0, markedToday: markedToday.map(String).includes(String(a.course._id)) };
    }),
  );
  return {
    currentSemester: current,
    totals: { courses: assignments.length, students: studentIds.length, upcomingExams: upcomingExams.length, unreadNotifications: unread },
    courses: perCourse,
    upcomingExams,
    pendingMarks,
    announcements: feed.items,
    examPerformance: (await examinationReport({}, pairsFilter(await teacherPairs(user.profileId)))).slice(0, 8).reverse(),
  };
}

export async function studentDashboard(user) {
  const current = await getCurrentSemester();
  const enrollments = await Enrollment.find({ student: user.profileId, status: 'enrolled' }).populate('course', 'code title credits').lean();
  const scope = pairsFilter(enrollments.map((e) => ({ course: e.course._id, semester: e.semester })));
  const [attendance, upcomingExams, results, feed, unread] = await Promise.all([
    getStudentSummary(user.profileId, current ? { semester: current._id } : {}),
    Examination.find(withScope({ examDate: { $gte: todayUtc() }, status: 'scheduled' }, scope)).populate('course', 'code title').sort({ examDate: 1 }).limit(5).lean(),
    getMyResults(user.profileId),
    getFeed(user, { skip: 0, limit: 5 }),
    Notification.countDocuments({ user: user.id, isRead: false }),
  ]);
  const recentResults = results.courses.flatMap((c) => c.results).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  return {
    currentSemester: current,
    totals: {
      courses: enrollments.length,
      credits: enrollments.reduce((s, e) => s + (e.course.credits || 0), 0),
      attendancePercent: attendance.overall.percentage,
      averageGradePoint: results.summary.averageGradePoint,
      unreadNotifications: unread,
    },
    attendance,
    upcomingExams,
    recentResults,
    announcements: feed.items,
  };
}

export async function studentStats() {
  const [bySemester, byGender, byStatus] = await Promise.all([
    Student.aggregate([{ $match: { isArchived: false } }, { $group: { _id: '$semester', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Student.aggregate([{ $match: { isArchived: false } }, { $group: { _id: { $ifNull: ['$gender', 'unspecified'] }, count: { $sum: 1 } } }]),
    Student.aggregate([{ $group: { _id: '$isArchived', count: { $sum: 1 } } }]),
  ]);
  return {
    bySemester: bySemester.map((r) => ({ semester: r._id, count: r.count })),
    byGender: byGender.map((r) => ({ gender: r._id, count: r.count })),
    active: byStatus.find((r) => r._id === false)?.count || 0,
    archived: byStatus.find((r) => r._id === true)?.count || 0,
  };
}
