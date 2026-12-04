import { api, cleanParams } from './api.js';

// Thin, UI-agnostic wrappers around the REST API. Each returns the `data` envelope (and `meta` for lists).
const unwrap = (p) => p.then((r) => r.data);
const get = (url, params) => unwrap(api.get(url, { params: cleanParams(params) }));
const post = (url, body) => unwrap(api.post(url, body));
const patch = (url, body) => unwrap(api.patch(url, body));
const put = (url, body) => unwrap(api.put(url, body));
const del = (url) => unwrap(api.delete(url));

export const authService = {
  login: (body) => post('/auth/login', body),
  logout: () => post('/auth/logout'),
  me: () => get('/auth/me'),
  changePassword: (body) => patch('/auth/change-password', body),
};

export const studentService = {
  list: (params) => get('/students', params),
  get: (id) => get(`/students/${id}`),
  create: (body) => post('/students', body),
  update: (id, body) => patch(`/students/${id}`, body),
  archive: (id) => patch(`/students/${id}/archive`),
  restore: (id) => patch(`/students/${id}/restore`),
  setStatus: (id, isActive) => patch(`/students/${id}/status`, { isActive }),
  me: () => get('/students/me'),
  updateMe: (body) => patch('/students/me', body),
};

export const teacherService = {
  list: (params) => get('/teachers', params),
  get: (id) => get(`/teachers/${id}`),
  create: (body) => post('/teachers', body),
  update: (id, body) => patch(`/teachers/${id}`, body),
  archive: (id) => patch(`/teachers/${id}/archive`),
  restore: (id) => patch(`/teachers/${id}/restore`),
  setStatus: (id, isActive) => patch(`/teachers/${id}/status`, { isActive }),
  me: () => get('/teachers/me'),
  updateMe: (body) => patch('/teachers/me', body),
  myCourses: (params) => get('/teachers/me/courses', params),
  myStudents: (params) => get('/teachers/me/students', params),
};

export const departmentService = {
  list: (params) => get('/departments', params),
  get: (id) => get(`/departments/${id}`),
  create: (body) => post('/departments', body),
  update: (id, body) => patch(`/departments/${id}`, body),
  setStatus: (id, status) => patch(`/departments/${id}/status`, { status }),
  remove: (id) => del(`/departments/${id}`),
};

export const semesterService = {
  list: (params) => get('/semesters', params),
  create: (body) => post('/semesters', body),
  update: (id, body) => patch(`/semesters/${id}`, body),
  setCurrent: (id) => patch(`/semesters/${id}/current`),
  remove: (id) => del(`/semesters/${id}`),
};

export const courseService = {
  list: (params) => get('/courses', params),
  get: (id) => get(`/courses/${id}`),
  create: (body) => post('/courses', body),
  update: (id, body) => patch(`/courses/${id}`, body),
  remove: (id) => del(`/courses/${id}`),
  students: (id, params) => get(`/courses/${id}/students`, params),
};

export const assignmentService = {
  list: (params) => get('/course-assignments', params),
  create: (body) => post('/course-assignments', body),
  remove: (id) => del(`/course-assignments/${id}`),
};

export const enrollmentService = {
  list: (params) => get('/enrollments', params),
  create: (body) => post('/enrollments', body),
  withdraw: (id) => patch(`/enrollments/${id}/withdraw`),
  mine: () => get('/enrollments/me'),
};

export const attendanceService = {
  mark: (body) => post('/attendance', body),
  list: (params) => get('/attendance', params),
  sheet: (params) => get('/attendance/sheet', params),
  summary: (params) => get('/attendance/summary', params),
  mySummary: (params) => get('/attendance/me/summary', params),
  studentSummary: (id) => get(`/attendance/students/${id}/summary`),
  correct: (id, body) => patch(`/attendance/${id}`, body),
};

export const examService = {
  list: (params) => get('/examinations', params),
  get: (id) => get(`/examinations/${id}`),
  create: (body) => post('/examinations', body),
  update: (id, body) => patch(`/examinations/${id}`, body),
  remove: (id) => del(`/examinations/${id}`),
  marksSheet: (id) => get(`/examinations/${id}/marks`),
  enterMarks: (id, marks) => post(`/examinations/${id}/marks`, { marks }),
  publish: (id) => post(`/examinations/${id}/publish`),
};

export const resultService = {
  list: (params) => get('/results', params),
  mine: () => get('/results/me'),
  requestCorrection: (id, body) => post(`/results/${id}/corrections`, body),
  reviewCorrection: (id, correctionId, body) => patch(`/results/${id}/corrections/${correctionId}`, body),
};

export const announcementService = {
  feed: (params) => get('/announcements/feed', params),
  list: (params) => get('/announcements', params),
  create: (body) => post('/announcements', body),
  update: (id, body) => patch(`/announcements/${id}`, body),
  archive: (id) => patch(`/announcements/${id}/archive`),
  restore: (id) => patch(`/announcements/${id}/restore`),
  remove: (id) => del(`/announcements/${id}`),
};

export const notificationService = {
  list: (params) => get('/notifications', params),
  unreadCount: () => get('/notifications/unread-count'),
  markRead: (id) => patch(`/notifications/${id}/read`),
  markAllRead: () => patch('/notifications/read-all'),
  remove: (id) => del(`/notifications/${id}`),
};

export const reportService = {
  dashboard: () => get('/reports/dashboard'),
  departments: (params) => get('/reports/departments', params),
  enrollments: (params) => get('/reports/enrollments', params),
  attendance: (params) => get('/reports/attendance', params),
  examinations: (params) => get('/reports/examinations', params),
  students: () => get('/reports/students'),
  grades: () => get('/reports/grades'),
};

export const settingsService = {
  get: () => get('/settings'),
  update: (body) => put('/settings', body),
  audit: (params) => get('/audit-logs', params),
};
