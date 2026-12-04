import { User, Student, Department, Enrollment } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, getSort } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { ROLES } from '../config/constants.js';
import { audit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';
import { revokeAllSessions } from './auth.service.js';

const POPULATE = [
  { path: 'user', select: 'email isActive lastLoginAt' },
  { path: 'department', select: 'code name' },
];

async function assertActiveDepartment(id) {
  const dept = await Department.findById(id).select('status').lean();
  if (!dept) throw ApiError.badRequest('Department not found', [{ field: 'body.department', message: 'Department not found' }]);
  if (dept.status !== 'active') throw ApiError.badRequest('Department is inactive', [{ field: 'body.department', message: 'Department is inactive' }]);
}

async function assertUniqueEmail(email, exceptUserId) {
  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing && String(existing._id) !== String(exceptUserId)) {
    throw ApiError.conflict('Email is already in use', [{ field: 'body.email', message: 'Email is already in use' }]);
  }
}

async function assertUniqueStudentId(studentId, exceptId) {
  const existing = await Student.findOne({ studentId }).select('_id').lean();
  if (existing && String(existing._id) !== String(exceptId)) {
    throw ApiError.conflict('Student ID is already in use', [{ field: 'body.studentId', message: 'Student ID is already in use' }]);
  }
}

export async function createStudent(data, actor) {
  await Promise.all([assertActiveDepartment(data.department), assertUniqueEmail(data.email), assertUniqueStudentId(data.studentId)]);
  const { fullName, email, password, ...profile } = data;

  const student = await withTransaction(async (session) => {
    const [user] = await User.create([{ name: fullName, email, password, role: ROLES.STUDENT }], { session });
    const [s] = await Student.create([{ ...profile, fullName, user: user._id }], { session });
    await audit(actor, 'STUDENT_CREATED', 'Student', s._id, { studentId: s.studentId }, session);
    await notifyUsers([user._id], { type: 'account', title: 'Welcome to Smart Campus', message: 'Your student account has been created.', link: '/student/profile' }, session);
    return s;
  });
  return Student.findById(student._id).populate(POPULATE).lean();
}

export async function listStudents(query, pg) {
  const filter = { isArchived: query.archived ?? false };
  if (query.department) filter.department = query.department;
  if (query.semester) filter.semester = query.semester;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: rx }, { studentId: rx }];
  }
  if (query.isActive !== undefined) {
    filter.user = { $in: await User.distinct('_id', { role: ROLES.STUDENT, isActive: query.isActive }) };
  }
  const [items, total] = await Promise.all([
    Student.find(filter)
      .sort(getSort(query.sort, ['fullName', 'studentId', 'semester', 'admissionDate', 'createdAt'], { createdAt: -1 }))
      .skip(pg.skip)
      .limit(pg.limit)
      .populate(POPULATE)
      .lean(),
    Student.countDocuments(filter),
  ]);
  return { items, total };
}

export async function getStudent(id) {
  const s = await Student.findById(id).populate(POPULATE).lean();
  if (!s) throw ApiError.notFound('Student not found');
  const enrollments = await Enrollment.find({ student: id })
    .populate('course', 'code title credits')
    .populate('semester', 'name academicYear')
    .sort({ createdAt: -1 })
    .lean();
  return { ...s, enrollments };
}

export async function getStudentByUser(userId) {
  const s = await Student.findOne({ user: userId }).populate(POPULATE).lean();
  if (!s) throw ApiError.notFound('Student profile not found');
  return s;
}

export async function updateStudent(id, data, actor) {
  const student = await Student.findById(id);
  if (!student) throw ApiError.notFound('Student not found');
  if (data.department) await assertActiveDepartment(data.department);
  if (data.email) await assertUniqueEmail(data.email, student.user);
  if (data.studentId) await assertUniqueStudentId(data.studentId, id);

  const { email, ...profile } = data;
  await withTransaction(async (session) => {
    Object.assign(student, profile);
    await student.save({ session });
    const userUpdate = {};
    if (email) userUpdate.email = email;
    if (profile.fullName) userUpdate.name = profile.fullName;
    if (Object.keys(userUpdate).length) await User.updateOne({ _id: student.user }, userUpdate, { session, runValidators: true });
    await audit(actor, 'STUDENT_UPDATED', 'Student', student._id, { fields: Object.keys(data) }, session);
  });
  return Student.findById(id).populate(POPULATE).lean();
}

export async function updateMyProfile(profileId, data) {
  const s = await Student.findByIdAndUpdate(profileId, data, { returnDocument: 'after', runValidators: true }).populate(POPULATE).lean();
  if (!s) throw ApiError.notFound('Student profile not found');
  return s;
}

/** Archives the student: deactivates login, revokes sessions and withdraws active enrollments, atomically. */
export async function archiveStudent(id, actor) {
  const student = await Student.findById(id);
  if (!student) throw ApiError.notFound('Student not found');
  if (student.isArchived) throw ApiError.badRequest('Student is already archived');
  await withTransaction(async (session) => {
    student.isArchived = true;
    student.archivedAt = new Date();
    await student.save({ session });
    await User.updateOne({ _id: student.user }, { isActive: false }, { session });
    await revokeAllSessions(student.user, session);
    await Enrollment.updateMany({ student: id, status: 'enrolled' }, { status: 'withdrawn', withdrawnAt: new Date() }, { session });
    await audit(actor, 'STUDENT_ARCHIVED', 'Student', student._id, { studentId: student.studentId }, session);
  });
  return Student.findById(id).populate(POPULATE).lean();
}

export async function restoreStudent(id, actor) {
  const student = await Student.findById(id);
  if (!student) throw ApiError.notFound('Student not found');
  if (!student.isArchived) throw ApiError.badRequest('Student is not archived');
  await withTransaction(async (session) => {
    student.isArchived = false;
    student.archivedAt = undefined;
    await student.save({ session });
    await User.updateOne({ _id: student.user }, { isActive: true }, { session });
    await audit(actor, 'STUDENT_RESTORED', 'Student', student._id, {}, session);
  });
  return Student.findById(id).populate(POPULATE).lean();
}

export async function setStudentStatus(id, isActive, actor) {
  const student = await Student.findById(id).lean();
  if (!student) throw ApiError.notFound('Student not found');
  if (student.isArchived && isActive) throw ApiError.badRequest('Restore the archived student before activating the account');
  await withTransaction(async (session) => {
    await User.updateOne({ _id: student.user }, { isActive }, { session });
    if (!isActive) await revokeAllSessions(student.user, session);
    await audit(actor, isActive ? 'STUDENT_ACTIVATED' : 'STUDENT_DEACTIVATED', 'Student', student._id, {}, session);
  });
  return Student.findById(id).populate(POPULATE).lean();
}
