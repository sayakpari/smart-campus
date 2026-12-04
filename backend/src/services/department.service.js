import { Department, Student, Teacher, Course } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, getSort } from '../utils/pagination.js';
import { audit } from './audit.service.js';

async function validateHead(headId, departmentId) {
  if (!headId) return;
  const teacher = await Teacher.findById(headId).select('department isArchived').lean();
  if (!teacher || teacher.isArchived) throw ApiError.badRequest('Department head must be an active teacher');
  if (departmentId && String(teacher.department) !== String(departmentId)) {
    throw ApiError.badRequest('Department head must belong to this department');
  }
}

export async function createDepartment(data, actor) {
  if (data.head) throw ApiError.badRequest('Assign the department head after teachers are added to the department');
  const dept = await Department.create(data);
  await audit(actor, 'DEPARTMENT_CREATED', 'Department', dept._id, { code: dept.code });
  return dept;
}

export async function listDepartments(query, pg) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }];
  }
  const [items, total] = await Promise.all([
    Department.find(filter)
      .sort(getSort(query.sort, ['name', 'code', 'createdAt'], { name: 1 }))
      .skip(pg.skip)
      .limit(pg.limit)
      .populate('head', 'fullName employeeId')
      .lean(),
    Department.countDocuments(filter),
  ]);
  // Attach live counts for each department on the page.
  const ids = items.map((d) => d._id);
  const [students, teachers, courses] = await Promise.all([
    Student.aggregate([{ $match: { department: { $in: ids }, isArchived: false } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
    Teacher.aggregate([{ $match: { department: { $in: ids }, isArchived: false } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
    Course.aggregate([{ $match: { department: { $in: ids } } }, { $group: { _id: '$department', n: { $sum: 1 } } }]),
  ]);
  const map = (arr) => Object.fromEntries(arr.map((r) => [String(r._id), r.n]));
  const [sm, tm, cm] = [map(students), map(teachers), map(courses)];
  return {
    items: items.map((d) => ({ ...d, counts: { students: sm[d._id] || 0, teachers: tm[d._id] || 0, courses: cm[d._id] || 0 } })),
    total,
  };
}

export async function getDepartment(id) {
  const dept = await Department.findById(id).populate('head', 'fullName employeeId').lean();
  if (!dept) throw ApiError.notFound('Department not found');
  const [students, teachers, courses] = await Promise.all([
    Student.countDocuments({ department: id, isArchived: false }),
    Teacher.countDocuments({ department: id, isArchived: false }),
    Course.find({ department: id }).select('code title credits semesterLevel isActive').sort({ code: 1 }).lean(),
  ]);
  return { ...dept, counts: { students, teachers, courses: courses.length }, courses };
}

export async function updateDepartment(id, data, actor) {
  const dept = await Department.findById(id);
  if (!dept) throw ApiError.notFound('Department not found');
  if (data.head !== undefined) await validateHead(data.head, id);
  Object.assign(dept, data);
  await dept.save();
  await audit(actor, 'DEPARTMENT_UPDATED', 'Department', dept._id, { fields: Object.keys(data) });
  return dept;
}

export async function setDepartmentStatus(id, status, actor) {
  const dept = await Department.findByIdAndUpdate(id, { status }, { returnDocument: 'after' });
  if (!dept) throw ApiError.notFound('Department not found');
  await audit(actor, 'DEPARTMENT_STATUS_CHANGED', 'Department', dept._id, { status });
  return dept;
}

/** Hard delete only when nothing references the department; otherwise deactivate instead. */
export async function deleteDepartment(id, actor) {
  const dept = await Department.findById(id);
  if (!dept) throw ApiError.notFound('Department not found');
  const [s, t, c] = await Promise.all([
    Student.exists({ department: id }),
    Teacher.exists({ department: id }),
    Course.exists({ department: id }),
  ]);
  if (s || t || c) {
    throw ApiError.conflict('Department has students, teachers or courses. Deactivate it instead of deleting.');
  }
  await dept.deleteOne();
  await audit(actor, 'DEPARTMENT_DELETED', 'Department', dept._id, { code: dept.code });
}
