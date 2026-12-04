import { Router } from 'express';
import { z } from 'zod';
import * as c from '../controllers/people.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, optionalObjectId } from '../validators/common.js';
import * as v from '../validators/people.validators.js';
import { ROLES } from '../config/constants.js';

const { ADMIN, TEACHER, STUDENT } = ROLES;

export const studentRoutes = Router();
studentRoutes.use(authenticate);
studentRoutes.get('/me', authorize(STUDENT), c.getMyStudentProfile);
studentRoutes.patch('/me', authorize(STUDENT), validate({ body: v.updateMyStudentProfileSchema }), c.updateMyStudentProfile);
studentRoutes.get('/', authorize(ADMIN), validate({ query: v.listStudentsQuery }), c.listStudents);
studentRoutes.post('/', authorize(ADMIN), validate({ body: v.createStudentSchema }), c.createStudent);
studentRoutes.get('/:id', authorize(ADMIN), validate({ params: idParam }), c.getStudent);
studentRoutes.patch('/:id', authorize(ADMIN), validate({ params: idParam, body: v.updateStudentSchema }), c.updateStudent);
studentRoutes.patch('/:id/archive', authorize(ADMIN), validate({ params: idParam }), c.archiveStudent);
studentRoutes.patch('/:id/restore', authorize(ADMIN), validate({ params: idParam }), c.restoreStudent);
studentRoutes.patch('/:id/status', authorize(ADMIN), validate({ params: idParam, body: v.statusSchema }), c.setStudentStatus);

export const teacherRoutes = Router();
teacherRoutes.use(authenticate);
teacherRoutes.get('/me', authorize(TEACHER), c.getMyTeacherProfile);
teacherRoutes.patch('/me', authorize(TEACHER), validate({ body: v.updateMyTeacherProfileSchema }), c.updateMyTeacherProfile);
teacherRoutes.get('/me/courses', authorize(TEACHER), validate({ query: z.object({ semester: optionalObjectId }) }), c.getMyCourses);
teacherRoutes.get(
  '/me/students',
  authorize(TEACHER),
  validate({ query: z.object({ course: optionalObjectId, semester: optionalObjectId, search: z.string().trim().max(100).optional() }) }),
  c.getMyStudents,
);
teacherRoutes.get('/', authorize(ADMIN), validate({ query: v.listTeachersQuery }), c.listTeachers);
teacherRoutes.post('/', authorize(ADMIN), validate({ body: v.createTeacherSchema }), c.createTeacher);
teacherRoutes.get('/:id', authorize(ADMIN), validate({ params: idParam }), c.getTeacher);
teacherRoutes.patch('/:id', authorize(ADMIN), validate({ params: idParam, body: v.updateTeacherSchema }), c.updateTeacher);
teacherRoutes.patch('/:id/archive', authorize(ADMIN), validate({ params: idParam }), c.archiveTeacher);
teacherRoutes.patch('/:id/restore', authorize(ADMIN), validate({ params: idParam }), c.restoreTeacher);
teacherRoutes.patch('/:id/status', authorize(ADMIN), validate({ params: idParam, body: v.statusSchema }), c.setTeacherStatus);
