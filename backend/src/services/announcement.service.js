import { Announcement, User, Student, Teacher, Enrollment, CourseAssignment, Course, Department } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { getSort, escapeRegex } from '../utils/pagination.js';
import { ROLES } from '../config/constants.js';
import { assertTeacherAssigned, getCurrentSemester } from './access.service.js';
import { notifyUsers } from './notification.service.js';
import { audit } from './audit.service.js';

const POPULATE = [
  { path: 'course', select: 'code title' },
  { path: 'department', select: 'code name' },
  { path: 'createdBy', select: 'name role' },
];

// Real importance for sorting. Alphabetical order would put "normal" above "important".
// Worked out in the query, so existing records need no migration; a missing priority counts as normal.
const PRIORITY_RANK = {
  $switch: {
    branches: [
      { case: { $eq: ['$priority', 'urgent'] }, then: 2 },
      { case: { $eq: ['$priority', 'important'] }, then: 1 },
    ],
    default: 0,
  },
};

/** Resolves the user ids an announcement targets. */
async function resolveRecipients(a) {
  switch (a.audience) {
    case 'all':
      return User.distinct('_id', { isActive: true });
    case 'students':
      return User.distinct('_id', { isActive: true, role: ROLES.STUDENT });
    case 'teachers':
      return User.distinct('_id', { isActive: true, role: ROLES.TEACHER });
    case 'course': {
      const current = await getCurrentSemester();
      const sem = current ? { semester: current._id } : {};
      const [studentIds, teacherIds] = await Promise.all([
        Enrollment.distinct('student', { course: a.course, status: 'enrolled', ...sem }),
        CourseAssignment.distinct('teacher', { course: a.course, ...sem }),
      ]);
      const [su, tu] = await Promise.all([
        Student.distinct('user', { _id: { $in: studentIds } }),
        Teacher.distinct('user', { _id: { $in: teacherIds } }),
      ]);
      return [...su, ...tu];
    }
    case 'department': {
      const [su, tu] = await Promise.all([
        Student.distinct('user', { department: a.department, isArchived: false }),
        Teacher.distinct('user', { department: a.department, isArchived: false }),
      ]);
      return [...su, ...tu];
    }
    default:
      return [];
  }
}

async function assertTargets(data, user) {
  if (user.role === ROLES.TEACHER) {
    if (data.audience !== 'course') throw ApiError.forbidden('Teachers can only post announcements to their own courses');
    // Course announcements reach the current semester's class, so the teacher must teach it this semester.
    const current = await getCurrentSemester();
    await assertTeacherAssigned(user.profileId, data.course, current?._id);
  }
  if (data.audience === 'course' && !(await Course.exists({ _id: data.course }))) throw ApiError.badRequest('Course not found');
  if (data.audience === 'department' && !(await Department.exists({ _id: data.department }))) throw ApiError.badRequest('Department not found');
}

function normalizeTargets(data) {
  const d = { ...data };
  if (d.audience && d.audience !== 'course') d.course = null;
  if (d.audience && d.audience !== 'department') d.department = null;
  return d;
}

export async function createAnnouncement(input, user) {
  const data = normalizeTargets({ audience: 'all', ...input });
  await assertTargets(data, user);
  const a = await Announcement.create({ ...data, createdBy: user.id });
  // Notify immediately when the announcement is already live.
  if (a.publishAt <= new Date()) {
    const recipients = (await resolveRecipients(a)).filter((id) => String(id) !== String(user.id));
    // "/announcements" is resolved by the frontend to the recipient's role-specific page.
    await notifyUsers(recipients, { type: 'announcement', title: `New announcement: ${a.title}`.slice(0, 200), message: a.body.slice(0, 200), link: '/announcements' });
  }
  await audit(user, 'ANNOUNCEMENT_CREATED', 'Announcement', a._id, { audience: a.audience });
  return Announcement.findById(a._id).populate(POPULATE).lean();
}

async function loadOwned(id, user) {
  const a = await Announcement.findById(id);
  if (!a) throw ApiError.notFound('Announcement not found');
  if (user.role !== ROLES.ADMIN && String(a.createdBy) !== String(user.id)) throw ApiError.forbidden('You can only manage your own announcements');
  return a;
}

export async function updateAnnouncement(id, input, user) {
  const a = await loadOwned(id, user);
  const data = normalizeTargets(input);
  const merged = { audience: a.audience, course: a.course, department: a.department, ...data };
  // Re-check targets only when they change, so a teacher can still fix the text of an old announcement.
  if (user.role === ROLES.ADMIN || 'audience' in input || 'course' in input || 'department' in input) await assertTargets(merged, user);
  Object.assign(a, data);
  await a.save();
  await audit(user, 'ANNOUNCEMENT_UPDATED', 'Announcement', a._id, { fields: Object.keys(input) });
  return Announcement.findById(id).populate(POPULATE).lean();
}

export async function setArchived(id, isArchived, user) {
  const a = await loadOwned(id, user);
  a.isArchived = isArchived;
  await a.save();
  await audit(user, isArchived ? 'ANNOUNCEMENT_ARCHIVED' : 'ANNOUNCEMENT_RESTORED', 'Announcement', a._id);
  return Announcement.findById(id).populate(POPULATE).lean();
}

export async function deleteAnnouncement(id, user) {
  const a = await loadOwned(id, user);
  await a.deleteOne();
  await audit(user, 'ANNOUNCEMENT_DELETED', 'Announcement', a._id, { title: a.title });
}

/** Management list: admins see all, teachers see their own. */
export async function listAnnouncements(query, pg, user) {
  const filter = { isArchived: query.archived ?? false };
  if (query.audience) filter.audience = query.audience;
  if (query.search) filter.title = new RegExp(escapeRegex(query.search), 'i');
  if (user.role === ROLES.TEACHER) filter.createdBy = user.id;
  const [items, total] = await Promise.all([
    Announcement.find(filter).sort(getSort(query.sort, ['publishAt', 'title', 'createdAt'], { publishAt: -1 })).skip(pg.skip).limit(pg.limit).populate(POPULATE).lean(),
    Announcement.countDocuments(filter),
  ]);
  return { items, total };
}

/** Announcements visible to the current user right now. */
export async function getFeed(user, pg) {
  const now = new Date();
  const or = [{ audience: 'all' }];
  if (user.role === ROLES.ADMIN) {
    or.push({ audience: { $in: ['students', 'teachers', 'course', 'department'] } });
  } else if (user.role === ROLES.STUDENT) {
    const s = await Student.findById(user.profileId).select('department').lean();
    const courses = await Enrollment.distinct('course', { student: user.profileId, status: 'enrolled' });
    or.push({ audience: 'students' }, { audience: 'course', course: { $in: courses } }, { audience: 'department', department: s.department });
  } else if (user.role === ROLES.TEACHER) {
    const t = await Teacher.findById(user.profileId).select('department').lean();
    const courses = await CourseAssignment.distinct('course', { teacher: user.profileId });
    or.push({ audience: 'teachers' }, { audience: 'course', course: { $in: courses } }, { audience: 'department', department: t.department });
  }
  const filter = {
    isArchived: false,
    publishAt: { $lte: now },
    $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }, { $or: or }],
  };
  const [items, total] = await Promise.all([
    Announcement.aggregate([
      { $match: filter },
      { $addFields: { priorityRank: PRIORITY_RANK } },
      // _id breaks ties, so no announcement is repeated or lost between pages.
      { $sort: { priorityRank: -1, publishAt: -1, _id: -1 } },
      { $skip: pg.skip },
      { $limit: pg.limit },
      { $unset: 'priorityRank' },
    ]),
    Announcement.countDocuments(filter),
  ]);
  await Announcement.populate(items, POPULATE.map((p) => ({ ...p, options: { lean: true } })));
  return { items, total };
}
