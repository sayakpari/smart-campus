import { User, Teacher, Department, CourseAssignment, Enrollment, Student } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, getSort } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { ROLES } from '../config/constants.js';
import { audit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';
import { revokeAllSessions } from './auth.service.js';
import { getCurrentSemester } from './access.service.js';

const POPULATE = [
  { path: 'user', select: 'email isActive lastLoginAt' },
  { path: 'department', select: 'code name' },
];

async function assertActiveDepartment(id) {
  const dept = await Department.findById(id).select('status').lean();
  if (!dept) throw ApiError.badRequest('Department not found', [{ field: 'body.department', message: 'Department not found' }]);
  if (dept.status !== 'active') throw ApiError.badRequest('Department is inactive', [{ field: 'body.department', message: 'Department is inactive' }]);
}

async function assertUnique(email, employeeId, except = {}) {
  if (email) {
    const u = await User.findOne({ email }).select('_id').lean();
    if (u && String(u._id) !== String(except.userId)) throw ApiError.conflict('Email is already in use', [{ field: 'body.email', message: 'Email is already in use' }]);
  }
  if (employeeId) {
    const t = await Teacher.findOne({ employeeId }).select('_id').lean();
    if (t && String(t._id) !== String(except.teacherId)) throw ApiError.conflict('Employee ID is already in use', [{ field: 'body.employeeId', message: 'Employee ID is already in use' }]);
  }
}

export async function createTeacher(data, actor) {
  await Promise.all([assertActiveDepartment(data.department), assertUnique(data.email, data.employeeId)]);
  const { fullName, email, password, ...profile } = data;
  const teacher = await withTransaction(async (session) => {
    const [user] = await User.create([{ name: fullName, email, password, role: ROLES.TEACHER }], { session });
    const [t] = await Teacher.create([{ ...profile, fullName, user: user._id }], { session });
    await audit(actor, 'TEACHER_CREATED', 'Teacher', t._id, { employeeId: t.employeeId }, session);
    await notifyUsers([user._id], { type: 'account', title: 'Welcome to Smart Campus', message: 'Your teacher account has been created.', link: '/teacher/profile' }, session);
    return t;
  });
  return Teacher.findById(teacher._id).populate(POPULATE).lean();
}

export async function listTeachers(query, pg) {
  const filter = { isArchived: query.archived ?? false };
  if (query.department) filter.department = query.department;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: rx }, { employeeId: rx }];
  }
  if (query.isActive !== undefined) {
    filter.user = { $in: await User.distinct('_id', { role: ROLES.TEACHER, isActive: query.isActive }) };
  }
  const [items, total] = await Promise.all([
    Teacher.find(filter)
      .sort(getSort(query.sort, ['fullName', 'employeeId', 'joiningDate', 'createdAt'], { createdAt: -1 }))
      .skip(pg.skip)
      .limit(pg.limit)
      .populate(POPULATE)
      .lean(),
    Teacher.countDocuments(filter),
  ]);
  return { items, total };
}

export async function getTeacher(id) {
  const t = await Teacher.findById(id).populate(POPULATE).lean();
  if (!t) throw ApiError.notFound('Teacher not found');
  const assignments = await CourseAssignment.find({ teacher: id })
    .populate('course', 'code title credits semesterLevel')
    .populate('semester', 'name academicYear isCurrent')
    .sort({ createdAt: -1 })
    .lean();
  return { ...t, assignments };
}

export async function getTeacherByUser(userId) {
  const t = await Teacher.findOne({ user: userId }).populate(POPULATE).lean();
  if (!t) throw ApiError.notFound('Teacher profile not found');
  return t;
}

export async function updateTeacher(id, data, actor) {
  const teacher = await Teacher.findById(id);
  if (!teacher) throw ApiError.notFound('Teacher not found');
  if (data.department) await assertActiveDepartment(data.department);
  await assertUnique(data.email, data.employeeId, { userId: teacher.user, teacherId: id });
  const { email, ...profile } = data;
  await withTransaction(async (session) => {
    if (profile.department && String(profile.department) !== String(teacher.department)) {
      // A teacher moving department can no longer head the old one.
      await Department.updateMany({ head: teacher._id }, { head: null }, { session });
    }
    Object.assign(teacher, profile);
    await teacher.save({ session });
    const userUpdate = {};
    if (email) userUpdate.email = email;
    if (profile.fullName) userUpdate.name = profile.fullName;
    if (Object.keys(userUpdate).length) await User.updateOne({ _id: teacher.user }, userUpdate, { session, runValidators: true });
    await audit(actor, 'TEACHER_UPDATED', 'Teacher', teacher._id, { fields: Object.keys(data) }, session);
  });
  return Teacher.findById(id).populate(POPULATE).lean();
}

export async function updateMyProfile(profileId, data) {
  const t = await Teacher.findByIdAndUpdate(profileId, data, { returnDocument: 'after', runValidators: true }).populate(POPULATE).lean();
  if (!t) throw ApiError.notFound('Teacher profile not found');
  return t;
}

export async function archiveTeacher(id, actor) {
  const teacher = await Teacher.findById(id);
  if (!teacher) throw ApiError.notFound('Teacher not found');
  if (teacher.isArchived) throw ApiError.badRequest('Teacher is already archived');
  await withTransaction(async (session) => {
    teacher.isArchived = true;
    teacher.archivedAt = new Date();
    await teacher.save({ session });
    await User.updateOne({ _id: teacher.user }, { isActive: false }, { session });
    await revokeAllSessions(teacher.user, session);
    await Department.updateMany({ head: teacher._id }, { head: null }, { session });
    await audit(actor, 'TEACHER_ARCHIVED', 'Teacher', teacher._id, { employeeId: teacher.employeeId }, session);
  });
  return Teacher.findById(id).populate(POPULATE).lean();
}

export async function restoreTeacher(id, actor) {
  const teacher = await Teacher.findById(id);
  if (!teacher) throw ApiError.notFound('Teacher not found');
  if (!teacher.isArchived) throw ApiError.badRequest('Teacher is not archived');
  await withTransaction(async (session) => {
    teacher.isArchived = false;
    teacher.archivedAt = undefined;
    await teacher.save({ session });
    await User.updateOne({ _id: teacher.user }, { isActive: true }, { session });
    await audit(actor, 'TEACHER_RESTORED', 'Teacher', teacher._id, {}, session);
  });
  return Teacher.findById(id).populate(POPULATE).lean();
}

export async function setTeacherStatus(id, isActive, actor) {
  const teacher = await Teacher.findById(id).lean();
  if (!teacher) throw ApiError.notFound('Teacher not found');
  if (teacher.isArchived && isActive) throw ApiError.badRequest('Restore the archived teacher before activating the account');
  await withTransaction(async (session) => {
    await User.updateOne({ _id: teacher.user }, { isActive }, { session });
    if (!isActive) await revokeAllSessions(teacher.user, session);
    await audit(actor, isActive ? 'TEACHER_ACTIVATED' : 'TEACHER_DEACTIVATED', 'Teacher', teacher._id, {}, session);
  });
  return Teacher.findById(id).populate(POPULATE).lean();
}

/** Courses assigned to the teacher, with enrolled-student counts. */
export async function getMyCourses(teacherId, semesterId) {
  const filter = { teacher: teacherId };
  if (semesterId) filter.semester = semesterId;
  const assignments = await CourseAssignment.find(filter)
    .populate({ path: 'course', select: 'code title credits semesterLevel department description', populate: { path: 'department', select: 'code name' } })
    .populate('semester', 'name academicYear isCurrent status')
    .sort({ createdAt: -1 })
    .lean();
  if (!assignments.length) return [];
  const counts = await Enrollment.aggregate([
    { $match: { $or: assignments.map((a) => ({ course: a.course._id, semester: a.semester._id })), status: 'enrolled' } },
    { $group: { _id: { course: '$course', semester: '$semester' }, n: { $sum: 1 } } },
  ]);
  const key = (c, s) => `${c}:${s}`;
  const countMap = Object.fromEntries(counts.map((c) => [key(c._id.course, c._id.semester), c.n]));
  return assignments.map((a) => ({ ...a, enrolledCount: countMap[key(a.course._id, a.semester._id)] || 0 }));
}

/** Distinct students enrolled in any course the teacher is assigned to (optionally per course/semester). */
export async function getMyStudents(teacherId, { course, semester, search } = {}) {
  const sem = semester || (await getCurrentSemester())?._id;
  const aFilter = { teacher: teacherId };
  if (sem) aFilter.semester = sem;
  if (course) aFilter.course = course;
  const assignments = await CourseAssignment.find(aFilter).select('course semester').lean();
  if (!assignments.length) return [];
  const enrollments = await Enrollment.find({
    $or: assignments.map((a) => ({ course: a.course, semester: a.semester })),
    status: 'enrolled',
  })
    .populate('course', 'code title')
    .lean();
  const byStudent = new Map();
  for (const e of enrollments) {
    const k = String(e.student);
    if (!byStudent.has(k)) byStudent.set(k, []);
    byStudent.get(k).push(e.course);
  }
  const sFilter = { _id: { $in: [...byStudent.keys()] }, isArchived: false };
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    sFilter.$or = [{ fullName: rx }, { studentId: rx }];
  }
  const students = await Student.find(sFilter).populate(POPULATE).sort({ fullName: 1 }).lean();
  return students.map((s) => ({ ...s, courses: byStudent.get(String(s._id)) }));
}
