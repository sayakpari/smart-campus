import { Examination, Result, Enrollment, Student, Course, Semester } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransaction } from '../utils/transaction.js';
import { escapeRegex, getSort } from '../utils/pagination.js';
import { toUtcDay, todayUtc } from '../utils/date.js';
import { ROLES } from '../config/constants.js';
import { assertCanManageCourse, teacherScope, studentPairs, pairsFilter, withScope } from './access.service.js';
import { getSettings, calculateGrade } from './settings.service.js';
import { audit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';

const EXAM_POPULATE = [
  { path: 'course', select: 'code title' },
  { path: 'semester', select: 'name academicYear' },
  { path: 'createdBy', select: 'name role' },
];

async function loadExam(id) {
  const exam = await Examination.findById(id);
  if (!exam) throw ApiError.notFound('Examination not found');
  return exam;
}

async function assertCanViewExam(user, exam) {
  if (user.role === ROLES.STUDENT) {
    if (!(await Enrollment.exists({ student: user.profileId, course: exam.course, semester: exam.semester, status: { $ne: 'withdrawn' } }))) {
      throw ApiError.forbidden('You are not enrolled in this course');
    }
    return;
  }
  await assertCanManageCourse(user, exam.course, exam.semester);
}

export async function createExam(data, user) {
  const [course, semester] = await Promise.all([Course.findById(data.course).lean(), Semester.findById(data.semester).lean()]);
  if (!course) throw ApiError.badRequest('Course not found');
  if (!semester) throw ApiError.badRequest('Semester not found');
  await assertCanManageCourse(user, data.course, data.semester);
  const exam = await Examination.create({ ...data, createdBy: user.id });
  await audit(user, 'EXAM_CREATED', 'Examination', exam._id, { title: exam.title, course: data.course });

  // Let enrolled students know about the newly scheduled exam.
  const studentIds = await Enrollment.find({ course: data.course, semester: data.semester, status: 'enrolled' }).distinct('student');
  const users = await Student.find({ _id: { $in: studentIds } }).distinct('user');
  await notifyUsers(users, {
    type: 'system', title: 'Examination scheduled',
    message: `${exam.title} for ${course.code} on ${exam.examDate.toISOString().slice(0, 10)}.`, link: '/student/examinations',
  });
  return Examination.findById(exam._id).populate(EXAM_POPULATE).lean();
}

export async function listExams(query, pg, user) {
  const filter = {};
  for (const k of ['course', 'semester', 'status']) if (query[k]) filter[k] = query[k];
  if (query.isPublished !== undefined) filter.isPublished = query.isPublished;
  if (query.search) filter.title = new RegExp(escapeRegex(query.search), 'i');
  // Exams belong to a course in a semester: limit teachers and students to their own pairs.
  if (user.role === ROLES.TEACHER) withScope(filter, await teacherScope(user.profileId, query));
  if (user.role === ROLES.STUDENT) {
    const pairs = await studentPairs(user.profileId);
    if (query.course && !pairs.some((p) => String(p.course) === String(query.course))) throw ApiError.forbidden('You do not have access to this course');
    withScope(filter, pairsFilter(pairs));
  }
  const [items, total] = await Promise.all([
    Examination.find(filter)
      .sort(getSort(query.sort, ['examDate', 'title', 'createdAt'], { examDate: -1 }))
      .skip(pg.skip)
      .limit(pg.limit)
      .populate(EXAM_POPULATE)
      .lean(),
    Examination.countDocuments(filter),
  ]);
  if (user.role === ROLES.STUDENT) return { items, total };
  const counts = await Result.aggregate([
    { $match: { examination: { $in: items.map((e) => e._id) } } },
    { $group: { _id: '$examination', n: { $sum: 1 }, passed: { $sum: { $cond: ['$isPass', 1, 0] } } } },
  ]);
  const cMap = new Map(counts.map((c) => [String(c._id), c]));
  return { items: items.map((e) => ({ ...e, resultCount: cMap.get(String(e._id))?.n || 0, passCount: cMap.get(String(e._id))?.passed || 0 })), total };
}

export async function getExam(id, user) {
  const exam = await loadExam(id);
  await assertCanViewExam(user, exam);
  return Examination.findById(id).populate(EXAM_POPULATE).lean();
}

export async function updateExam(id, data, user) {
  const exam = await loadExam(id);
  await assertCanManageCourse(user, exam.course, exam.semester);
  const marksChanged = data.totalMarks !== undefined || data.passingMarks !== undefined;
  if (marksChanged && (exam.isPublished || (await Result.exists({ examination: id })))) {
    throw ApiError.badRequest('Total/passing marks cannot be changed after marks have been entered');
  }
  Object.assign(exam, data);
  await exam.save();
  await audit(user, 'EXAM_UPDATED', 'Examination', exam._id, { fields: Object.keys(data) });
  return Examination.findById(id).populate(EXAM_POPULATE).lean();
}

export async function deleteExam(id, user) {
  const exam = await loadExam(id);
  await assertCanManageCourse(user, exam.course, exam.semester);
  if (exam.isPublished || (await Result.exists({ examination: id }))) {
    throw ApiError.conflict('Examination has marks recorded and cannot be deleted. Cancel it instead.');
  }
  await exam.deleteOne();
  await audit(user, 'EXAM_DELETED', 'Examination', exam._id, { title: exam.title });
}

/** Enrolled students for the exam with their current marks. */
export async function getMarksSheet(id, user) {
  const exam = await loadExam(id);
  await assertCanManageCourse(user, exam.course, exam.semester);
  const enrollments = await Enrollment.find({ course: exam.course, semester: exam.semester, status: 'enrolled' }).select('student').lean();
  const [students, results] = await Promise.all([
    Student.find({ _id: { $in: enrollments.map((e) => e.student) }, isArchived: false }).select('fullName studentId').sort({ fullName: 1 }).lean(),
    Result.find({ examination: id }).lean(),
  ]);
  const rMap = new Map(results.map((r) => [String(r.student), r]));
  return {
    exam: await Examination.findById(id).populate(EXAM_POPULATE).lean(),
    students: students.map((s) => ({ ...s, result: rMap.get(String(s._id)) || null })),
  };
}

/** Bulk marks entry/update. Only the assigned teacher, only before publication. */
export async function enterMarks(id, { marks }, user) {
  const exam = await loadExam(id);
  if (user.role !== ROLES.TEACHER) throw ApiError.forbidden('Only the assigned teacher can enter marks');
  await assertCanManageCourse(user, exam.course, exam.semester);
  if (exam.isPublished) throw ApiError.badRequest('Results are already published. Submit a correction request instead.');
  if (exam.status === 'cancelled') throw ApiError.badRequest('Cannot enter marks for a cancelled examination');
  if (toUtcDay(exam.examDate) > todayUtc()) throw ApiError.badRequest('Marks can only be entered on or after the examination date');

  const ids = marks.map((m) => m.student);
  if (new Set(ids).size !== ids.length) throw ApiError.badRequest('Each student can only appear once');
  const errors = [];
  marks.forEach((m, i) => {
    if (m.marksObtained > exam.totalMarks) errors.push({ field: `body.marks.${i}.marksObtained`, message: `Marks cannot exceed total marks (${exam.totalMarks})` });
    if (m.marksObtained < 0) errors.push({ field: `body.marks.${i}.marksObtained`, message: 'Marks cannot be negative' });
  });
  if (errors.length) throw ApiError.badRequest('Invalid marks', errors);

  const enrolled = new Set((await Enrollment.find({ course: exam.course, semester: exam.semester, status: 'enrolled', student: { $in: ids } }).distinct('student')).map(String));
  const notEnrolled = ids.filter((s) => !enrolled.has(s));
  if (notEnrolled.length) throw ApiError.badRequest('Marks can only be entered for enrolled students', notEnrolled.map((s) => ({ field: 'body.marks.student', message: `Student ${s} is not enrolled` })));

  const { gradeScale } = await getSettings();
  const ops = marks.map((m) => {
    const obtained = m.isAbsent ? 0 : m.marksObtained;
    const g = calculateGrade(obtained, exam.totalMarks, exam.passingMarks, gradeScale);
    return {
      updateOne: {
        filter: { examination: exam._id, student: m.student },
        update: {
          $set: { marksObtained: obtained, isAbsent: m.isAbsent, remarks: m.remarks || '', ...g, enteredBy: user.id, course: exam.course, isPublished: false },
        },
        upsert: true,
      },
    };
  });
  await withTransaction(async (session) => {
    await Result.bulkWrite(ops, { session });
    if (exam.status === 'scheduled' && exam.examDate <= new Date()) {
      exam.status = 'completed';
      await exam.save({ session });
    }
  });
  return { saved: ops.length };
}

/** Publishes results: flips the exam and all its results atomically, then notifies students. */
export async function publishResults(id, user) {
  const exam = await loadExam(id);
  if (exam.isPublished) throw ApiError.badRequest('Results are already published');
  const count = await Result.countDocuments({ examination: id });
  if (!count) throw ApiError.badRequest('No marks have been entered for this examination');
  const course = await Course.findById(exam.course).select('code').lean();

  await withTransaction(async (session) => {
    exam.isPublished = true;
    exam.publishedAt = new Date();
    exam.publishedBy = user.id;
    if (exam.status === 'scheduled') exam.status = 'completed';
    await exam.save({ session });
    await Result.updateMany({ examination: id }, { isPublished: true }, { session });
    const studentIds = await Result.find({ examination: id }).session(session).distinct('student');
    const users = await Student.find({ _id: { $in: studentIds } }).session(session).distinct('user');
    await notifyUsers(users, { type: 'result', title: 'Result published', message: `Results for ${exam.title} (${course.code}) are now available.`, link: '/student/results' }, session);
    await audit(user, 'RESULTS_PUBLISHED', 'Examination', exam._id, { results: count }, session);
  });
  return Examination.findById(id).populate(EXAM_POPULATE).lean();
}

export async function listResults(query, pg, user) {
  const filter = {};
  for (const k of ['examination', 'course', 'student']) if (query[k]) filter[k] = query[k];
  if (query.pendingCorrections) filter['corrections.status'] = 'pending';
  if (user.role === ROLES.STUDENT) {
    filter.student = user.profileId;
    filter.isPublished = true; // hidden until publication
  } else if (user.role === ROLES.TEACHER) {
    // Results carry no semester: limit them through the examinations of the teacher's course + semester pairs.
    const examIds = await Examination.distinct('_id', await teacherScope(user.profileId, { course: query.course }));
    withScope(filter, { examination: { $in: examIds } });
  }
  const q = Result.find(filter)
    .sort(getSort(query.sort, ['marksObtained', 'percentage', 'createdAt'], { createdAt: -1 }))
    .populate('student', 'fullName studentId')
    .populate('course', 'code title')
    .populate('examination', 'title type examDate totalMarks passingMarks isPublished')
    .populate('corrections.requestedBy', 'name role')
    .lean();
  if (query.format !== 'csv') q.skip(pg.skip).limit(pg.limit);
  const [items, total] = await Promise.all([q, Result.countDocuments(filter)]);
  return { items, total };
}

/** Published results for the logged-in student, grouped by course, with GPA-style averages. */
export async function getMyResults(studentId) {
  const results = await Result.find({ student: studentId, isPublished: true })
    .populate('course', 'code title credits')
    .populate('examination', 'title type examDate totalMarks passingMarks')
    .sort({ createdAt: -1 })
    .lean();
  const byCourse = new Map();
  for (const r of results) {
    const k = String(r.course._id);
    if (!byCourse.has(k)) byCourse.set(k, { course: r.course, results: [] });
    byCourse.get(k).results.push(r);
  }
  const avgPoint = results.length ? Math.round((results.reduce((s, r) => s + (r.gradePoint || 0), 0) / results.length) * 100) / 100 : null;
  const passRate = results.length ? Math.round((results.filter((r) => r.isPass).length / results.length) * 10000) / 100 : null;
  return { summary: { total: results.length, averageGradePoint: avgPoint, passRate }, courses: [...byCourse.values()] };
}

async function applyMarks(result, newMarks, session) {
  const exam = await Examination.findById(result.examination).session(session).lean();
  if (newMarks > exam.totalMarks) throw ApiError.badRequest(`Marks cannot exceed total marks (${exam.totalMarks})`);
  const { gradeScale } = await getSettings();
  Object.assign(result, { marksObtained: newMarks, isAbsent: false, ...calculateGrade(newMarks, exam.totalMarks, exam.passingMarks, gradeScale) });
  return exam;
}

/**
 * Correction workflow for published results.
 * - Teacher (assigned): creates a pending request.
 * - Admin: correction is applied immediately and recorded.
 */
export async function requestCorrection(resultId, { newMarks, reason }, user) {
  const result = await Result.findById(resultId);
  if (!result) throw ApiError.notFound('Result not found');
  const exam = await Examination.findById(result.examination).lean();
  await assertCanManageCourse(user, exam.course, exam.semester);
  if (!result.isPublished) throw ApiError.badRequest('Result is not published yet; update the marks directly');
  if (newMarks > exam.totalMarks) throw ApiError.badRequest(`Marks cannot exceed total marks (${exam.totalMarks})`);
  if (result.corrections.some((c) => c.status === 'pending')) throw ApiError.conflict('A correction request is already pending for this result');

  const entry = { previousMarks: result.marksObtained, newMarks, reason, requestedBy: user.id, requestedAt: new Date() };
  if (user.role === ROLES.ADMIN) {
    await withTransaction(async (session) => {
      await applyMarks(result, newMarks, session);
      result.corrections.push({ ...entry, status: 'applied', reviewedBy: user.id, reviewedAt: new Date() });
      await result.save({ session });
      await audit(user, 'RESULT_CORRECTED', 'Result', result._id, entry, session);
      const s = await Student.findById(result.student).select('user').session(session).lean();
      await notifyUsers([s.user], { type: 'result', title: 'Result corrected', message: `Your marks for ${exam.title} were corrected.`, link: '/student/results' }, session);
    });
  } else {
    result.corrections.push({ ...entry, status: 'pending' });
    await result.save();
    await audit(user, 'RESULT_CORRECTION_REQUESTED', 'Result', result._id, entry);
  }
  return Result.findById(resultId).populate('student', 'fullName studentId').populate('examination', 'title totalMarks').lean();
}

export async function reviewCorrection(resultId, correctionId, { decision, reviewNote }, user) {
  const result = await Result.findById(resultId);
  if (!result) throw ApiError.notFound('Result not found');
  const correction = result.corrections.id(correctionId);
  if (!correction) throw ApiError.notFound('Correction request not found');
  if (correction.status !== 'pending') throw ApiError.badRequest('Correction request has already been reviewed');

  await withTransaction(async (session) => {
    let exam;
    if (decision === 'approved') exam = await applyMarks(result, correction.newMarks, session);
    Object.assign(correction, { status: decision, reviewedBy: user.id, reviewedAt: new Date(), reviewNote });
    await result.save({ session });
    await audit(user, decision === 'approved' ? 'RESULT_CORRECTION_APPROVED' : 'RESULT_CORRECTION_REJECTED', 'Result', result._id, { correctionId, newMarks: correction.newMarks }, session);
    if (exam) {
      const s = await Student.findById(result.student).select('user').session(session).lean();
      await notifyUsers([s.user], { type: 'result', title: 'Result corrected', message: `Your marks for ${exam.title} were corrected.`, link: '/student/results' }, session);
    }
  });
  return Result.findById(resultId).populate('student', 'fullName studentId').populate('examination', 'title totalMarks').lean();
}
