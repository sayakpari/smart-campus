import { CourseAssignment, Enrollment, Semester } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../config/constants.js';

/** True when the teacher is assigned to the course (optionally for a specific semester). */
export async function isTeacherAssigned(teacherId, courseId, semesterId) {
  const filter = { teacher: teacherId, course: courseId };
  if (semesterId) filter.semester = semesterId;
  return Boolean(await CourseAssignment.exists(filter));
}

export async function assertTeacherAssigned(teacherId, courseId, semesterId) {
  if (!(await isTeacherAssigned(teacherId, courseId, semesterId))) {
    throw ApiError.forbidden('You are not assigned to this course');
  }
}

/** Admins pass; teachers must be assigned; everyone else is forbidden. */
export async function assertCanManageCourse(user, courseId, semesterId) {
  if (user.role === ROLES.ADMIN) return;
  if (user.role === ROLES.TEACHER) return assertTeacherAssigned(user.profileId, courseId, semesterId);
  throw ApiError.forbidden();
}

export async function teacherCourseIds(teacherId, semesterId) {
  const filter = { teacher: teacherId };
  if (semesterId) filter.semester = semesterId;
  return CourseAssignment.distinct('course', filter);
}

/**
 * The (course, semester) pairs a teacher was assigned to. Course alone is not enough:
 * the same course is often taught by a different teacher in another semester.
 */
export async function teacherPairs(teacherId, { course, semester } = {}) {
  const filter = { teacher: teacherId };
  if (course) filter.course = course;
  if (semester) filter.semester = semester;
  return CourseAssignment.find(filter).select('course semester -_id').lean();
}

/** The (course, semester) pairs a student is (or was) enrolled in, excluding withdrawals. */
export async function studentPairs(studentId) {
  return Enrollment.find({ student: studentId, status: { $ne: 'withdrawn' } }).select('course semester -_id').lean();
}

/** Mongo filter matching documents keyed by course + semester to the given pairs (matches nothing when empty). */
export function pairsFilter(pairs) {
  if (!pairs.length) return { _id: { $in: [] } };
  return { $or: pairs.map((p) => ({ course: p.course, semester: p.semester })) };
}

/**
 * Filter limiting a teacher to the course + semester pairs they taught.
 * Asking for a course they never taught (in the requested semester, if any) is forbidden.
 */
export async function teacherScope(teacherId, { course, semester } = {}) {
  const pairs = await teacherPairs(teacherId, { course, semester });
  if (course && !pairs.length) throw ApiError.forbidden('You are not assigned to this course');
  return pairsFilter(pairs);
}

/** Adds a scope filter to an existing query filter without clobbering its own $or. */
export function withScope(filter, scope) {
  filter.$and = [...(filter.$and || []), scope];
  return filter;
}

export async function studentCourseIds(studentId, { includeWithdrawn = false } = {}) {
  const filter = { student: studentId };
  if (!includeWithdrawn) filter.status = { $ne: 'withdrawn' };
  return Enrollment.distinct('course', filter);
}

export async function getCurrentSemester() {
  return Semester.findOne({ isCurrent: true }).lean();
}
