import { CourseAssignment, Teacher, Course, Semester } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { audit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';

export async function createAssignment({ teacher, course, semester }, actor) {
  const [t, c, s] = await Promise.all([
    Teacher.findById(teacher).select('isArchived user fullName').lean(),
    Course.findById(course).select('isActive code title').lean(),
    Semester.findById(semester).select('status name').lean(),
  ]);
  if (!t || t.isArchived) throw ApiError.badRequest('Teacher not found or archived');
  if (!c || !c.isActive) throw ApiError.badRequest('Course not found or inactive');
  if (!s) throw ApiError.badRequest('Semester not found');
  if (s.status === 'completed') throw ApiError.badRequest('Cannot assign teachers to a completed semester');
  if (await CourseAssignment.exists({ teacher, course, semester })) throw ApiError.conflict('Teacher is already assigned to this course for this semester');

  const a = await CourseAssignment.create({ teacher, course, semester, assignedBy: actor.id });
  await audit(actor, 'COURSE_ASSIGNED', 'CourseAssignment', a._id, { teacher, course, semester });
  await notifyUsers([t.user], {
    type: 'system',
    title: 'New course assignment',
    message: `You have been assigned to ${c.code} - ${c.title} (${s.name}).`,
    link: '/teacher/courses',
  });
  return CourseAssignment.findById(a._id)
    .populate('teacher', 'fullName employeeId')
    .populate('course', 'code title')
    .populate('semester', 'name academicYear')
    .lean();
}

export async function listAssignments(query, pg) {
  const filter = {};
  for (const k of ['teacher', 'course', 'semester']) if (query[k]) filter[k] = query[k];
  const [items, total] = await Promise.all([
    CourseAssignment.find(filter)
      .sort({ createdAt: -1 })
      .skip(pg.skip)
      .limit(pg.limit)
      .populate('teacher', 'fullName employeeId')
      .populate('course', 'code title')
      .populate('semester', 'name academicYear isCurrent')
      .lean(),
    CourseAssignment.countDocuments(filter),
  ]);
  return { items, total };
}

export async function deleteAssignment(id, actor) {
  const a = await CourseAssignment.findByIdAndDelete(id);
  if (!a) throw ApiError.notFound('Assignment not found');
  await audit(actor, 'COURSE_UNASSIGNED', 'CourseAssignment', a._id, { teacher: a.teacher, course: a.course, semester: a.semester });
}
