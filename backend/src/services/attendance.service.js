import mongoose from 'mongoose';
import { Attendance, Enrollment, Semester, Student, Course } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { toUtcDay, todayUtc } from '../utils/date.js';
import { withTransaction } from '../utils/transaction.js';
import { ROLES } from '../config/constants.js';
import { getSort } from '../utils/pagination.js';
import { assertCanManageCourse, assertTeacherAssigned, teacherPairs, teacherScope, pairsFilter, withScope } from './access.service.js';
import { getSettings, attendancePercent } from './settings.service.js';
import { audit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';

const oid = (v) => new mongoose.Types.ObjectId(String(v));

async function validateDate(dateInput, semesterId) {
  const date = toUtcDay(dateInput);
  if (!date) throw ApiError.badRequest('Invalid date');
  if (date > todayUtc()) throw ApiError.badRequest('Attendance cannot be recorded for a future date');
  const semester = await Semester.findById(semesterId).lean();
  if (!semester) throw ApiError.badRequest('Semester not found');
  if (date < toUtcDay(semester.startDate) || date > toUtcDay(semester.endDate)) {
    throw ApiError.badRequest('Date is outside the semester period');
  }
  return date;
}

/** Bulk attendance for one course session. Only the assigned teacher can mark it. */
export async function markAttendance({ course, semester, date: dateInput, records }, user) {
  await assertTeacherAssigned(user.profileId, course, semester);
  const date = await validateDate(dateInput, semester);

  const ids = records.map((r) => r.student);
  if (new Set(ids).size !== ids.length) throw ApiError.badRequest('Each student can only appear once per session');

  const enrolled = await Enrollment.find({ course, semester, status: 'enrolled', student: { $in: ids } }).distinct('student');
  const enrolledSet = new Set(enrolled.map(String));
  const notEnrolled = ids.filter((id) => !enrolledSet.has(id));
  if (notEnrolled.length) {
    throw ApiError.badRequest('Attendance can only be recorded for enrolled students', notEnrolled.map((s) => ({ field: 'records.student', message: `Student ${s} is not enrolled` })));
  }

  const existing = await Attendance.find({ course, date, student: { $in: ids } }).select('student').lean();
  if (existing.length) {
    throw ApiError.conflict(`Attendance already recorded for ${existing.length} student(s) on this date. Use correction to change it.`);
  }

  const docs = records.map((r) => ({
    student: r.student, course, semester, date, status: r.status, remarks: r.remarks || '', teacher: user.profileId, markedBy: user.id,
  }));
  const courseDoc = await Course.findById(course).select('code title').lean();
  await withTransaction(async (session) => {
    await Attendance.insertMany(docs, { session });
    const absentees = records.filter((r) => r.status === 'absent').map((r) => r.student);
    if (absentees.length) {
      const users = await Student.find({ _id: { $in: absentees } }).distinct('user').session(session);
      await notifyUsers(users, {
        type: 'attendance',
        title: 'Marked absent',
        message: `You were marked absent in ${courseDoc.code} on ${date.toISOString().slice(0, 10)}.`,
        link: '/student/attendance',
      }, session);
    }
  });
  return { date, count: docs.length };
}

/** Roster for a course session with any already-recorded statuses. */
export async function getAttendanceSheet({ course, semester, date: dateInput }, user) {
  await assertCanManageCourse(user, course, semester);
  const date = toUtcDay(dateInput);
  const enrollments = await Enrollment.find({ course, semester, status: 'enrolled' }).select('student').lean();
  const students = await Student.find({ _id: { $in: enrollments.map((e) => e.student) }, isArchived: false })
    .select('fullName studentId semester')
    .sort({ fullName: 1 })
    .lean();
  const records = await Attendance.find({ course, semester, date }).lean();
  const recMap = new Map(records.map((r) => [String(r.student), r]));
  return {
    date,
    alreadyMarked: records.length > 0,
    students: students.map((s) => {
      const r = recMap.get(String(s._id));
      return { ...s, attendanceId: r?._id || null, status: r?.status || null, remarks: r?.remarks || '' };
    }),
  };
}

export async function listAttendance(query, pg, user) {
  const filter = {};
  for (const k of ['course', 'semester', 'student', 'status']) if (query[k]) filter[k] = query[k];
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = toUtcDay(query.from);
    if (query.to) filter.date.$lte = toUtcDay(query.to);
  }
  if (user.role === ROLES.STUDENT) filter.student = user.profileId;
  // Teachers only see the course + semester pairs they taught, not the same course in other semesters.
  if (user.role === ROLES.TEACHER) withScope(filter, await teacherScope(user.profileId, query));
  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .sort(getSort(query.sort, ['date', 'status', 'createdAt'], { date: -1 }))
      .skip(pg.skip)
      .limit(pg.limit)
      .populate('student', 'fullName studentId')
      .populate('course', 'code title')
      .populate('teacher', 'fullName')
      .populate('corrections.correctedBy', 'name role')
      .lean(),
    Attendance.countDocuments(filter),
  ]);
  return { items, total };
}

/** Authorised correction with an audit trail (assigned teacher or admin). */
export async function correctAttendance(id, { status, reason }, user) {
  const record = await Attendance.findById(id);
  if (!record) throw ApiError.notFound('Attendance record not found');
  await assertCanManageCourse(user, record.course, record.semester);
  if (record.status === status) throw ApiError.badRequest('New status is the same as the current status');
  const previousStatus = record.status;
  record.corrections.push({ previousStatus, newStatus: status, reason, correctedBy: user.id, correctedAt: new Date() });
  record.status = status;
  await record.save();
  await audit(user, 'ATTENDANCE_CORRECTED', 'Attendance', record._id, { previousStatus, newStatus: status, reason });
  return record;
}

async function aggregateCounts(match) {
  const rows = await Attendance.aggregate([
    { $match: match },
    {
      $group: {
        _id: { student: '$student', course: '$course' },
        present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
        late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
      },
    },
  ]);
  return rows;
}

/** Per-student attendance percentages for one course (all enrolled students, including those with no records). */
export async function getCourseSummary({ course, semester }, user) {
  await assertCanManageCourse(user, course, semester);
  const settings = await getSettings();
  const match = { course: oid(course) };
  if (semester) match.semester = oid(semester);
  const enrollFilter = { course, status: 'enrolled' };
  if (semester) enrollFilter.semester = semester;
  if (user?.role === ROLES.TEACHER) {
    // Without a semester, summarise only the semesters this teacher taught the course.
    const scope = pairsFilter(await teacherPairs(user.profileId, { course, semester }));
    withScope(match, scope);
    withScope(enrollFilter, scope);
  }
  const [rows, enrollments, sessions] = await Promise.all([
    aggregateCounts(match),
    Enrollment.find(enrollFilter).select('student').lean(),
    Attendance.distinct('date', match),
  ]);
  const students = await Student.find({ _id: { $in: enrollments.map((e) => e.student) } }).select('fullName studentId').sort({ fullName: 1 }).lean();
  const rowMap = new Map(rows.map((r) => [String(r._id.student), r]));
  const items = students.map((s) => {
    const r = rowMap.get(String(s._id)) || { present: 0, absent: 0, late: 0 };
    const total = r.present + r.absent + r.late;
    const percentage = attendancePercent(r, settings.lateCountsAsPresent);
    return {
      student: s, present: r.present, absent: r.absent, late: r.late, total, percentage,
      belowThreshold: percentage !== null && percentage < settings.minAttendancePercent,
    };
  });
  return { totalSessions: sessions.length, threshold: settings.minAttendancePercent, items };
}

/** Attendance summary for one student across courses. */
export async function getStudentSummary(studentId, { semester } = {}, user) {
  const settings = await getSettings();
  const match = { student: oid(studentId) };
  if (semester) match.semester = oid(semester);
  if (user?.role === ROLES.TEACHER) withScope(match, pairsFilter(await teacherPairs(user.profileId)));
  const rows = await aggregateCounts(match);
  const courses = await Course.find({ _id: { $in: rows.map((r) => r._id.course) } }).select('code title').lean();
  const cMap = new Map(courses.map((c) => [String(c._id), c]));
  const totals = { present: 0, absent: 0, late: 0 };
  const items = rows.map((r) => {
    totals.present += r.present;
    totals.absent += r.absent;
    totals.late += r.late;
    return {
      course: cMap.get(String(r._id.course)), present: r.present, absent: r.absent, late: r.late,
      total: r.present + r.absent + r.late, percentage: attendancePercent(r, settings.lateCountsAsPresent),
    };
  }).sort((a, b) => (a.course?.code || '').localeCompare(b.course?.code || ''));
  return {
    overall: { ...totals, total: totals.present + totals.absent + totals.late, percentage: attendancePercent(totals, settings.lateCountsAsPresent) },
    threshold: settings.minAttendancePercent,
    lateCountsAsPresent: settings.lateCountsAsPresent,
    items,
  };
}

/** Teachers may only view summaries of students enrolled in their courses. */
export async function assertCanViewStudent(user, studentId) {
  if (user.role === ROLES.ADMIN) return;
  if (user.role === ROLES.STUDENT) {
    if (String(user.profileId) !== String(studentId)) throw ApiError.forbidden();
    return;
  }
  const scope = pairsFilter(await teacherPairs(user.profileId));
  if (!(await Enrollment.exists(withScope({ student: studentId }, scope)))) throw ApiError.forbidden('Student is not enrolled in your courses');
}
