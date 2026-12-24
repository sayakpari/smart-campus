import * as reports from '../services/report.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { sendCsv } from '../utils/csv.js';
import { ROLES } from '../config/constants.js';
import { teacherScope } from '../services/access.service.js';

const respond = (req, res, data, filename, columns) =>
  req.validated?.query?.format === 'csv' ? sendCsv(res, filename, columns, data) : sendSuccess(res, { data });

export const dashboard = async (req, res) => {
  const fn = { [ROLES.ADMIN]: reports.adminDashboard, [ROLES.TEACHER]: reports.teacherDashboard, [ROLES.STUDENT]: reports.studentDashboard }[req.user.role];
  sendSuccess(res, { data: await fn(req.user) });
};

export const departments = async (req, res) =>
  respond(req, res, await reports.departmentStats(), 'department-statistics.csv', [
    { key: 'code', label: 'Code' }, { key: 'name', label: 'Department' }, { key: 'status', label: 'Status' },
    { key: 'students', label: 'Students' }, { key: 'teachers', label: 'Teachers' }, { key: 'courses', label: 'Courses' },
  ]);

export const enrollments = async (req, res) =>
  respond(req, res, await reports.enrollmentStats(req.validated.query), 'course-enrollments.csv', [
    { key: 'code', label: 'Course Code' }, { key: 'title', label: 'Course' }, { key: 'department', label: 'Department' }, { key: 'enrolled', label: 'Enrolled' },
  ]);

export const attendance = async (req, res) =>
  respond(req, res, await reports.attendanceReport(req.validated.query), 'attendance-report.csv', [
    { key: 'code', label: 'Course Code' }, { key: 'title', label: 'Course' }, { key: 'department', label: 'Department' },
    { key: 'sessions', label: 'Sessions' }, { key: 'students', label: 'Students' }, { key: 'present', label: 'Present' },
    { key: 'late', label: 'Late' }, { key: 'absent', label: 'Absent' }, { key: 'averagePercent', label: 'Average %' },
    { key: 'belowThreshold', label: 'Below Threshold' },
  ]);

export const examinations = async (req, res) => {
  // Teachers: only exams of the course + semester pairs they taught (also for CSV export).
  const scope = req.user.role === ROLES.TEACHER ? await teacherScope(req.user.profileId, req.validated.query) : undefined;
  return respond(req, res, await reports.examinationReport(req.validated.query, scope), 'examination-performance.csv', [
    { key: 'course', label: 'Course' }, { key: 'title', label: 'Examination' }, { key: 'type', label: 'Type' },
    { key: 'examDate', label: 'Date' }, { key: 'students', label: 'Students' }, { key: 'passed', label: 'Passed' },
    { key: 'failed', label: 'Failed' }, { key: 'passPercent', label: 'Pass %' }, { key: 'averagePercent', label: 'Average %' },
  ]);
};

export const students = async (_req, res) => sendSuccess(res, { data: await reports.studentStats() });
export const grades = async (_req, res) => sendSuccess(res, { data: await reports.gradeDistribution() });
