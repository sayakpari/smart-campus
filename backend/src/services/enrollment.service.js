import { Enrollment, Course, Semester, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransaction } from '../utils/transaction.js';
import { audit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';

/**
 * Enrolls one or more students in a course for a semester.
 * Eligibility: course active, semester not completed, student active & not archived,
 * same department as the course, and student semester >= course semester level.
 * Returns which students were enrolled and which were skipped (with reasons).
 */
export async function enrollStudents({ course: courseId, semester: semesterId, students }, actor) {
  const [course, semester] = await Promise.all([
    Course.findById(courseId).lean(),
    Semester.findById(semesterId).lean(),
  ]);
  if (!course) throw ApiError.badRequest('Course not found');
  if (!course.isActive) throw ApiError.badRequest('Course is inactive');
  if (!semester) throw ApiError.badRequest('Semester not found');
  if (semester.status === 'completed') throw ApiError.badRequest('Cannot enroll into a completed semester');

  const uniqueIds = [...new Set(students)];
  const [profiles, existing] = await Promise.all([
    Student.find({ _id: { $in: uniqueIds } }).populate('user', 'isActive').lean(),
    Enrollment.find({ course: courseId, semester: semesterId, student: { $in: uniqueIds } }).lean(),
  ]);
  const profileMap = new Map(profiles.map((p) => [String(p._id), p]));
  const existingMap = new Map(existing.map((e) => [String(e.student), e]));

  const toInsert = [];
  const toReactivate = [];
  const skipped = [];
  for (const id of uniqueIds) {
    const s = profileMap.get(id);
    const prior = existingMap.get(id);
    let reason = null;
    if (!s) reason = 'Student not found';
    else if (s.isArchived || !s.user?.isActive) reason = 'Student account is not active';
    else if (String(s.department) !== String(course.department)) reason = 'Student belongs to a different department';
    else if (s.semester < course.semesterLevel) reason = `Course requires semester ${course.semesterLevel} or above`;
    else if (prior && prior.status !== 'withdrawn') reason = 'Already enrolled';
    if (reason) skipped.push({ student: id, studentId: s?.studentId, name: s?.fullName, reason });
    else if (prior) toReactivate.push(prior._id);
    else toInsert.push({ student: id, course: courseId, semester: semesterId, enrolledBy: actor.id });
  }

  const enrolledIds = [...toInsert.map((d) => d.student), ...toReactivate.map((eid) => String(existing.find((e) => String(e._id) === String(eid)).student))];
  if (enrolledIds.length) {
    await withTransaction(async (session) => {
      if (toInsert.length) await Enrollment.insertMany(toInsert, { session });
      if (toReactivate.length) {
        await Enrollment.updateMany({ _id: { $in: toReactivate } }, { status: 'enrolled', enrolledAt: new Date(), $unset: { withdrawnAt: 1 } }, { session });
      }
      await audit(actor, 'STUDENTS_ENROLLED', 'Course', course._id, { semester: semesterId, count: enrolledIds.length }, session);
      await notifyUsers(
        enrolledIds.map((id) => profileMap.get(id).user._id),
        { type: 'enrollment', title: 'New course enrollment', message: `You have been enrolled in ${course.code} - ${course.title} (${semester.name}).`, link: '/student/courses' },
        session,
      );
    });
  }
  return { enrolled: enrolledIds.length, enrolledStudents: enrolledIds, skipped };
}

export async function listEnrollments(query, pg) {
  const filter = {};
  for (const k of ['student', 'course', 'semester', 'status']) if (query[k]) filter[k] = query[k];
  const [items, total] = await Promise.all([
    Enrollment.find(filter)
      .sort({ createdAt: -1 })
      .skip(pg.skip)
      .limit(pg.limit)
      .populate('student', 'fullName studentId semester')
      .populate('course', 'code title credits')
      .populate('semester', 'name academicYear')
      .lean(),
    Enrollment.countDocuments(filter),
  ]);
  return { items, total };
}

export async function getMyEnrollments(studentId) {
  return Enrollment.find({ student: studentId })
    .populate({ path: 'course', select: 'code title credits semesterLevel description department', populate: { path: 'department', select: 'code name' } })
    .populate('semester', 'name academicYear isCurrent status')
    .sort({ createdAt: -1 })
    .lean();
}

export async function withdrawEnrollment(id, actor) {
  const e = await Enrollment.findById(id).populate('course', 'code title').populate({ path: 'student', select: 'user' });
  if (!e) throw ApiError.notFound('Enrollment not found');
  if (e.status === 'withdrawn') throw ApiError.badRequest('Enrollment is already withdrawn');
  e.status = 'withdrawn';
  e.withdrawnAt = new Date();
  await e.save();
  await audit(actor, 'ENROLLMENT_WITHDRAWN', 'Enrollment', e._id, { student: e.student._id, course: e.course._id });
  await notifyUsers([e.student.user], { type: 'enrollment', title: 'Enrollment withdrawn', message: `You have been withdrawn from ${e.course.code} - ${e.course.title}.`, link: '/student/courses' });
  return e;
}
