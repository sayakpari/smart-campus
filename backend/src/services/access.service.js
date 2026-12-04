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

export async function studentCourseIds(studentId, { includeWithdrawn = false } = {}) {
  const filter = { student: studentId };
  if (!includeWithdrawn) filter.status = { $ne: 'withdrawn' };
  return Enrollment.distinct('course', filter);
}

export async function getCurrentSemester() {
  return Semester.findOne({ isCurrent: true }).lean();
}
