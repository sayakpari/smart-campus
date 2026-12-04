import { Router } from 'express';
import { z } from 'zod';
import * as c from '../controllers/operations.controller.js';
import * as rc from '../controllers/report.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, objectId, optionalObjectId, paginationQuery } from '../validators/common.js';
import * as v from '../validators/operations.validators.js';
import { ROLES } from '../config/constants.js';

const { ADMIN, TEACHER, STUDENT } = ROLES;
const ALL = [ADMIN, TEACHER, STUDENT];
const pageQuery = z.object(paginationQuery);

export const attendanceRoutes = Router();
attendanceRoutes.use(authenticate);
attendanceRoutes.post('/', authorize(TEACHER), validate({ body: v.markAttendanceSchema }), c.markAttendance);
attendanceRoutes.get('/', authorize(...ALL), validate({ query: v.listAttendanceQuery }), c.listAttendance);
attendanceRoutes.get('/sheet', authorize(ADMIN, TEACHER), validate({ query: v.attendanceSheetQuery }), c.getAttendanceSheet);
attendanceRoutes.get('/summary', authorize(ADMIN, TEACHER), validate({ query: v.attendanceSummaryQuery }), c.getCourseSummary);
attendanceRoutes.get('/me/summary', authorize(STUDENT), validate({ query: z.object({ semester: optionalObjectId }) }), c.getMyAttendanceSummary);
attendanceRoutes.get('/students/:id/summary', authorize(ADMIN, TEACHER), validate({ params: idParam }), c.getStudentAttendanceSummary);
attendanceRoutes.patch('/:id', authorize(ADMIN, TEACHER), validate({ params: idParam, body: v.correctAttendanceSchema }), c.correctAttendance);

export const examRoutes = Router();
examRoutes.use(authenticate);
examRoutes.get('/', authorize(...ALL), validate({ query: v.listExamsQuery }), c.listExams);
examRoutes.post('/', authorize(ADMIN, TEACHER), validate({ body: v.createExamSchema }), c.createExam);
examRoutes.get('/:id', authorize(...ALL), validate({ params: idParam }), c.getExam);
examRoutes.patch('/:id', authorize(ADMIN, TEACHER), validate({ params: idParam, body: v.updateExamSchema }), c.updateExam);
examRoutes.delete('/:id', authorize(ADMIN, TEACHER), validate({ params: idParam }), c.deleteExam);
examRoutes.get('/:id/marks', authorize(ADMIN, TEACHER), validate({ params: idParam }), c.getMarksSheet);
examRoutes.post('/:id/marks', authorize(TEACHER), validate({ params: idParam, body: v.enterMarksSchema }), c.enterMarks);
examRoutes.post('/:id/publish', authorize(ADMIN), validate({ params: idParam }), c.publishResults);

export const resultRoutes = Router();
resultRoutes.use(authenticate);
resultRoutes.get('/me', authorize(STUDENT), c.getMyResults);
resultRoutes.get('/', authorize(...ALL), validate({ query: v.listResultsQuery }), c.listResults);
resultRoutes.post('/:id/corrections', authorize(ADMIN, TEACHER), validate({ params: idParam, body: v.correctionRequestSchema }), c.requestCorrection);
resultRoutes.patch(
  '/:id/corrections/:correctionId',
  authorize(ADMIN),
  validate({ params: z.object({ id: objectId, correctionId: objectId }), body: v.reviewCorrectionSchema }),
  c.reviewCorrection,
);

export const announcementRoutes = Router();
announcementRoutes.use(authenticate);
announcementRoutes.get('/feed', authorize(...ALL), validate({ query: pageQuery }), c.getFeed);
announcementRoutes.get('/', authorize(ADMIN, TEACHER), validate({ query: v.listAnnouncementsQuery }), c.listAnnouncements);
announcementRoutes.post('/', authorize(ADMIN, TEACHER), validate({ body: v.createAnnouncementSchema }), c.createAnnouncement);
announcementRoutes.patch('/:id', authorize(ADMIN, TEACHER), validate({ params: idParam, body: v.updateAnnouncementSchema }), c.updateAnnouncement);
announcementRoutes.patch('/:id/archive', authorize(ADMIN, TEACHER), validate({ params: idParam }), c.archiveAnnouncement);
announcementRoutes.patch('/:id/restore', authorize(ADMIN, TEACHER), validate({ params: idParam }), c.restoreAnnouncement);
announcementRoutes.delete('/:id', authorize(ADMIN, TEACHER), validate({ params: idParam }), c.deleteAnnouncement);

export const notificationRoutes = Router();
notificationRoutes.use(authenticate);
notificationRoutes.get('/', validate({ query: v.listNotificationsQuery }), c.listNotifications);
notificationRoutes.get('/unread-count', c.unreadCount);
notificationRoutes.patch('/read-all', c.markAllRead);
notificationRoutes.patch('/:id/read', validate({ params: idParam }), c.markRead);
notificationRoutes.delete('/:id', validate({ params: idParam }), c.deleteNotification);

export const settingsRoutes = Router();
settingsRoutes.use(authenticate);
settingsRoutes.get('/', authorize(...ALL), c.getSettings);
settingsRoutes.put('/', authorize(ADMIN), validate({ body: v.updateSettingsSchema }), c.updateSettings);

export const auditRoutes = Router();
auditRoutes.use(authenticate, authorize(ADMIN));
auditRoutes.get('/', validate({ query: pageQuery }), c.listAudit);

export const reportRoutes = Router();
reportRoutes.use(authenticate);
reportRoutes.get('/dashboard', authorize(...ALL), rc.dashboard);
reportRoutes.get('/departments', authorize(ADMIN), validate({ query: v.reportQuery }), rc.departments);
reportRoutes.get('/enrollments', authorize(ADMIN), validate({ query: v.reportQuery }), rc.enrollments);
reportRoutes.get('/attendance', authorize(ADMIN), validate({ query: v.reportQuery }), rc.attendance);
reportRoutes.get('/examinations', authorize(ADMIN, TEACHER), validate({ query: v.reportQuery }), rc.examinations);
reportRoutes.get('/students', authorize(ADMIN), rc.students);
reportRoutes.get('/grades', authorize(ADMIN), rc.grades);
