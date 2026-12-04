import { Semester, Enrollment, CourseAssignment, Examination } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, getSort } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { audit } from './audit.service.js';

export async function createSemester(data, actor) {
  return withTransaction(async (session) => {
    if (data.isCurrent) await Semester.updateMany({ isCurrent: true }, { isCurrent: false }, { session });
    const [sem] = await Semester.create([data], { session });
    await audit(actor, 'SEMESTER_CREATED', 'Semester', sem._id, { name: sem.name, academicYear: sem.academicYear }, session);
    return sem;
  });
}

export async function listSemesters(query, pg) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { academicYear: rx }];
  }
  const [items, total] = await Promise.all([
    Semester.find(filter).sort(getSort(query.sort, ['startDate', 'name', 'academicYear'], { startDate: -1 })).skip(pg.skip).limit(pg.limit).lean(),
    Semester.countDocuments(filter),
  ]);
  return { items, total };
}

export async function getSemester(id) {
  const sem = await Semester.findById(id).lean();
  if (!sem) throw ApiError.notFound('Semester not found');
  return sem;
}

export async function updateSemester(id, data, actor) {
  const sem = await Semester.findById(id);
  if (!sem) throw ApiError.notFound('Semester not found');
  await withTransaction(async (session) => {
    if (data.isCurrent) await Semester.updateMany({ _id: { $ne: id }, isCurrent: true }, { isCurrent: false }, { session });
    Object.assign(sem, data);
    await sem.save({ session });
    await audit(actor, 'SEMESTER_UPDATED', 'Semester', sem._id, { fields: Object.keys(data) }, session);
  });
  return sem;
}

export async function setCurrentSemester(id, actor) {
  return updateSemester(id, { isCurrent: true, status: 'active' }, actor);
}

export async function deleteSemester(id, actor) {
  const sem = await Semester.findById(id);
  if (!sem) throw ApiError.notFound('Semester not found');
  const [e, a, x] = await Promise.all([
    Enrollment.exists({ semester: id }),
    CourseAssignment.exists({ semester: id }),
    Examination.exists({ semester: id }),
  ]);
  if (e || a || x) throw ApiError.conflict('Semester has enrollments, assignments or examinations and cannot be deleted. Mark it completed instead.');
  await sem.deleteOne();
  await audit(actor, 'SEMESTER_DELETED', 'Semester', sem._id, { name: sem.name });
}
