import * as attendance from '../services/attendance.service.js';
import * as exams from '../services/exam.service.js';
import * as announcements from '../services/announcement.service.js';
import * as notifications from '../services/notification.service.js';
import * as settings from '../services/settings.service.js';
import { listAuditLogs } from '../services/audit.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { sendCsv } from '../utils/csv.js';
import { getPagination, buildMeta } from '../utils/pagination.js';
import { sendList } from './crud.helpers.js';

// ---- Attendance ----
export const markAttendance = async (req, res) => {
  const r = await attendance.markAttendance(req.body, req.user);
  sendSuccess(res, { status: 201, message: `Attendance recorded for ${r.count} student(s)`, data: r });
};
export const getAttendanceSheet = async (req, res) => sendSuccess(res, { data: await attendance.getAttendanceSheet(req.validated.query, req.user) });
export const listAttendance = (req, res) => sendList(req, res, attendance.listAttendance, req.user);
export const correctAttendance = async (req, res) =>
  sendSuccess(res, { message: 'Attendance corrected', data: await attendance.correctAttendance(req.params.id, req.body, req.user) });
export const getCourseSummary = async (req, res) => {
  const data = await attendance.getCourseSummary(req.validated.query, req.user);
  if (req.validated.query.format === 'csv') {
    return sendCsv(res, 'attendance-summary.csv', [
      { key: (r) => r.student.studentId, label: 'Student ID' },
      { key: (r) => r.student.fullName, label: 'Name' },
      { key: 'present', label: 'Present' },
      { key: 'late', label: 'Late' },
      { key: 'absent', label: 'Absent' },
      { key: 'total', label: 'Total Sessions' },
      { key: (r) => r.percentage ?? '', label: 'Attendance %' },
    ], data.items);
  }
  sendSuccess(res, { data });
};
export const getMyAttendanceSummary = async (req, res) =>
  sendSuccess(res, { data: await attendance.getStudentSummary(req.user.profileId, req.validated?.query || {}) });
export const getStudentAttendanceSummary = async (req, res) => {
  await attendance.assertCanViewStudent(req.user, req.params.id);
  sendSuccess(res, { data: await attendance.getStudentSummary(req.params.id, {}, req.user) });
};

// ---- Examinations & results ----
export const listExams = (req, res) => sendList(req, res, exams.listExams, req.user);
export const createExam = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Examination created successfully', data: await exams.createExam(req.body, req.user) });
export const getExam = async (req, res) => sendSuccess(res, { data: await exams.getExam(req.params.id, req.user) });
export const updateExam = async (req, res) =>
  sendSuccess(res, { message: 'Examination updated successfully', data: await exams.updateExam(req.params.id, req.body, req.user) });
export const deleteExam = async (req, res) => {
  await exams.deleteExam(req.params.id, req.user);
  sendSuccess(res, { message: 'Examination deleted' });
};
export const getMarksSheet = async (req, res) => sendSuccess(res, { data: await exams.getMarksSheet(req.params.id, req.user) });
export const enterMarks = async (req, res) => {
  const r = await exams.enterMarks(req.params.id, req.body, req.user);
  sendSuccess(res, { message: `Marks saved for ${r.saved} student(s)`, data: r });
};
export const publishResults = async (req, res) =>
  sendSuccess(res, { message: 'Results published', data: await exams.publishResults(req.params.id, req.user) });

export const listResults = async (req, res) => {
  const query = req.validated.query;
  const pg = getPagination(query);
  const { items, total } = await exams.listResults(query, pg, req.user);
  if (query.format === 'csv') {
    return sendCsv(res, 'results.csv', [
      { key: (r) => r.student?.studentId, label: 'Student ID' },
      { key: (r) => r.student?.fullName, label: 'Name' },
      { key: (r) => r.course?.code, label: 'Course' },
      { key: (r) => r.examination?.title, label: 'Examination' },
      { key: 'marksObtained', label: 'Marks' },
      { key: (r) => r.examination?.totalMarks, label: 'Total' },
      { key: 'percentage', label: 'Percentage' },
      { key: 'grade', label: 'Grade' },
      { key: (r) => (r.isPass ? 'PASS' : 'FAIL'), label: 'Status' },
      { key: (r) => (r.isPublished ? 'Yes' : 'No'), label: 'Published' },
    ], items);
  }
  sendSuccess(res, { data: items, meta: buildMeta(pg, total) });
};
export const getMyResults = async (req, res) => sendSuccess(res, { data: await exams.getMyResults(req.user.profileId) });
export const requestCorrection = async (req, res) =>
  sendSuccess(res, {
    status: 201,
    message: req.user.role === 'ADMIN' ? 'Correction applied' : 'Correction request submitted for admin approval',
    data: await exams.requestCorrection(req.params.id, req.body, req.user),
  });
export const reviewCorrection = async (req, res) =>
  sendSuccess(res, {
    message: `Correction ${req.body.decision}`,
    data: await exams.reviewCorrection(req.params.id, req.params.correctionId, req.body, req.user),
  });

// ---- Announcements ----
export const listAnnouncements = (req, res) => sendList(req, res, announcements.listAnnouncements, req.user);
export const getFeed = async (req, res) => {
  const pg = getPagination(req.validated?.query || {});
  const { items, total } = await announcements.getFeed(req.user, pg);
  sendSuccess(res, { data: items, meta: buildMeta(pg, total) });
};
export const createAnnouncement = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Announcement published', data: await announcements.createAnnouncement(req.body, req.user) });
export const updateAnnouncement = async (req, res) =>
  sendSuccess(res, { message: 'Announcement updated', data: await announcements.updateAnnouncement(req.params.id, req.body, req.user) });
export const archiveAnnouncement = async (req, res) =>
  sendSuccess(res, { message: 'Announcement archived', data: await announcements.setArchived(req.params.id, true, req.user) });
export const restoreAnnouncement = async (req, res) =>
  sendSuccess(res, { message: 'Announcement restored', data: await announcements.setArchived(req.params.id, false, req.user) });
export const deleteAnnouncement = async (req, res) => {
  await announcements.deleteAnnouncement(req.params.id, req.user);
  sendSuccess(res, { message: 'Announcement deleted' });
};

// ---- Notifications ----
export const listNotifications = async (req, res) => {
  const query = req.validated.query;
  const pg = getPagination(query);
  const { items, total, unreadCount } = await notifications.listNotifications(req.user.id, pg, query.unread);
  sendSuccess(res, { data: items, meta: { ...buildMeta(pg, total), unreadCount } });
};
export const unreadCount = async (req, res) => sendSuccess(res, { data: { count: await notifications.unreadCount(req.user.id) } });
export const markRead = async (req, res) => sendSuccess(res, { message: 'Marked as read', data: await notifications.markRead(req.user.id, req.params.id) });
export const markAllRead = async (req, res) =>
  sendSuccess(res, { message: 'All notifications marked as read', data: { updated: await notifications.markAllRead(req.user.id) } });
export const deleteNotification = async (req, res) => {
  await notifications.deleteNotification(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Notification deleted' });
};

// ---- Settings & audit ----
export const getSettings = async (_req, res) => sendSuccess(res, { data: await settings.getSettings() });
export const updateSettings = async (req, res) =>
  sendSuccess(res, { message: 'Settings updated', data: await settings.updateSettings(req.body, req.user) });
export const listAudit = async (req, res) => {
  const pg = getPagination(req.validated?.query || {});
  const { items, total } = await listAuditLogs(pg);
  sendSuccess(res, { data: items, meta: buildMeta(pg, total) });
};
