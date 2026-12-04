import { Course, Department, Enrollment, CourseAssignment, Examination, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, getSort } from '../utils/pagination.js';
import { audit } from './audit.service.js';
import { assertCanManageCourse, getCurrentSemester, studentCourseIds, teacherCourseIds } from './access.service.js';
import { ROLES } from '../config/constants.js';

async function assertDepartment(id) {
  const dept = await Department.findById(id).select('status').lean();
  if (!dept) throw ApiError.badRequest('Department not found', [{ field: 'body.department', message: 'Department not found' }]);
  if (dept.status !== 'active') throw ApiError.badRequest('Department is inactive', [{ field: 'body.department', message: 'Department is inactive' }]);
}

export async function createCourse(data, actor) {
  await assertDepartment(data.department);
  if (await Course.exists({ code: data.code })) throw ApiError.conflict('Course code already exists', [{ field: 'body.code', message: 'Course code already exists' }]);
  const course = await Course.create(data);
  await audit(actor, 'COURSE_CREATED', 'Course', course._id, { code: course.code });
  return Course.findById(course._id).populate('department', 'code name').lean();
}

export async function listCourses(query, pg, user) {
  const filter = {};
  if (query.department) filter.department = query.department;
  if (query.semesterLevel) filter.semesterLevel = query.semesterLevel;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ code: rx }, { title: rx }];
  }
  // Non-admins only see the courses they are connected to.
  if (user.role === ROLES.TEACHER) filter._id = { $in: await teacherCourseIds(user.profileId) };
  if (user.role === ROLES.STUDENT) filter._id = { $in: await studentCourseIds(user.profileId) };

  const [items, total] = await Promise.all([
    Course.find(filter)
      .sort(getSort(query.sort, ['code', 'title', 'credits', 'semesterLevel', 'createdAt'], { code: 1 }))
      .skip(pg.skip)
      .limit(pg.limit)
      .populate('department', 'code name')
      .lean(),
    Course.countDocuments(filter),
  ]);

  // Attach current-semester teachers and enrollment counts.
  const current = await getCurrentSemester();
  const ids = items.map((c) => c._id);
  const [assignments, counts] = await Promise.all([
    CourseAssignment.find({ course: { $in: ids }, ...(current ? { semester: current._id } : {}) }).populate('teacher', 'fullName employeeId').lean(),
    Enrollment.aggregate([
      { $match: { course: { $in: ids }, status: 'enrolled', ...(current ? { semester: current._id } : {}) } },
      { $group: { _id: '$course', n: { $sum: 1 } } },
    ]),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  return {
    items: items.map((c) => ({
      ...c,
      teachers: assignments.filter((a) => String(a.course) === String(c._id)).map((a) => a.teacher),
      enrolledCount: countMap[String(c._id)] || 0,
    })),
    total,
  };
}

export async function getCourse(id, user) {
  const course = await Course.findById(id).populate('department', 'code name').lean();
  if (!course) throw ApiError.notFound('Course not found');
  if (user.role === ROLES.TEACHER) await assertCanManageCourse(user, id);
  if (user.role === ROLES.STUDENT && !(await Enrollment.exists({ student: user.profileId, course: id }))) {
    throw ApiError.forbidden('You are not enrolled in this course');
  }
  const assignments = await CourseAssignment.find({ course: id })
    .populate('teacher', 'fullName employeeId')
    .populate('semester', 'name academicYear isCurrent')
    .lean();
  return { ...course, assignments };
}

export async function updateCourse(id, data, actor) {
  const course = await Course.findById(id);
  if (!course) throw ApiError.notFound('Course not found');
  if (data.department) await assertDepartment(data.department);
  if (data.code && data.code !== course.code && (await Course.exists({ code: data.code }))) {
    throw ApiError.conflict('Course code already exists', [{ field: 'body.code', message: 'Course code already exists' }]);
  }
  Object.assign(course, data);
  await course.save();
  await audit(actor, 'COURSE_UPDATED', 'Course', course._id, { fields: Object.keys(data) });
  return Course.findById(id).populate('department', 'code name').lean();
}

export async function deleteCourse(id, actor) {
  const course = await Course.findById(id);
  if (!course) throw ApiError.notFound('Course not found');
  const [e, a, x] = await Promise.all([
    Enrollment.exists({ course: id }),
    CourseAssignment.exists({ course: id }),
    Examination.exists({ course: id }),
  ]);
  if (e || a || x) throw ApiError.conflict('Course has enrollments, assignments or examinations. Deactivate it instead of deleting.');
  await course.deleteOne();
  await audit(actor, 'COURSE_DELETED', 'Course', course._id, { code: course.code });
}

/** Students enrolled in a course for a semester (defaults to the current semester). */
export async function getCourseStudents(courseId, semesterId, user) {
  const semester = semesterId || (await getCurrentSemester())?._id;
  if (!semester) throw ApiError.badRequest('No semester specified and no current semester configured');
  await assertCanManageCourse(user, courseId, semester);
  const enrollments = await Enrollment.find({ course: courseId, semester, status: 'enrolled' }).select('student').lean();
  return Student.find({ _id: { $in: enrollments.map((e) => e.student) }, isArchived: false })
    .populate('department', 'code name')
    .populate('user', 'email')
    .sort({ fullName: 1 })
    .lean();
}
