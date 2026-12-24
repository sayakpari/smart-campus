import { Router } from 'express';
import mongoose from 'mongoose';
import { authRoutes } from './auth.routes.js';
import { studentRoutes, teacherRoutes } from './people.routes.js';
import { departmentRoutes, semesterRoutes, courseRoutes, assignmentRoutes, enrollmentRoutes } from './academic.routes.js';
import {
  attendanceRoutes, examRoutes, resultRoutes, announcementRoutes, notificationRoutes, settingsRoutes, auditRoutes, reportRoutes,
} from './operations.routes.js';

export function apiRouter({ loginLimiter, accountLoginLimiter }) {
  const r = Router();
  r.get('/health', (_req, res) => {
    const dbState = ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown';
    const healthy = dbState === 'connected';
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      message: healthy ? 'OK' : 'Database unavailable',
      data: { status: healthy ? 'ok' : 'degraded', database: dbState, uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() },
    });
  });
  r.use('/auth', authRoutes(loginLimiter, accountLoginLimiter));
  r.use('/students', studentRoutes);
  r.use('/teachers', teacherRoutes);
  r.use('/departments', departmentRoutes);
  r.use('/semesters', semesterRoutes);
  r.use('/courses', courseRoutes);
  r.use('/course-assignments', assignmentRoutes);
  r.use('/enrollments', enrollmentRoutes);
  r.use('/attendance', attendanceRoutes);
  r.use('/examinations', examRoutes);
  r.use('/results', resultRoutes);
  r.use('/announcements', announcementRoutes);
  r.use('/notifications', notificationRoutes);
  r.use('/settings', settingsRoutes);
  r.use('/audit-logs', auditRoutes);
  r.use('/reports', reportRoutes);
  return r;
}
