import { Router } from 'express';
import * as c from '../controllers/academic.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/common.js';
import * as v from '../validators/academic.validators.js';
import { ROLES } from '../config/constants.js';

const { ADMIN, TEACHER, STUDENT } = ROLES;
const ALL = [ADMIN, TEACHER, STUDENT];

export const departmentRoutes = Router();
departmentRoutes.use(authenticate);
departmentRoutes.get('/', authorize(...ALL), validate({ query: v.listDepartmentsQuery }), c.listDepartments);
departmentRoutes.post('/', authorize(ADMIN), validate({ body: v.createDepartmentSchema }), c.createDepartment);
departmentRoutes.get('/:id', authorize(ADMIN), validate({ params: idParam }), c.getDepartment);
departmentRoutes.patch('/:id', authorize(ADMIN), validate({ params: idParam, body: v.updateDepartmentSchema }), c.updateDepartment);
departmentRoutes.patch('/:id/status', authorize(ADMIN), validate({ params: idParam, body: v.departmentStatusSchema }), c.setDepartmentStatus);
departmentRoutes.delete('/:id', authorize(ADMIN), validate({ params: idParam }), c.deleteDepartment);

export const semesterRoutes = Router();
semesterRoutes.use(authenticate);
semesterRoutes.get('/', authorize(...ALL), validate({ query: v.listSemestersQuery }), c.listSemesters);
semesterRoutes.post('/', authorize(ADMIN), validate({ body: v.createSemesterSchema }), c.createSemester);
semesterRoutes.get('/:id', authorize(...ALL), validate({ params: idParam }), c.getSemester);
semesterRoutes.patch('/:id', authorize(ADMIN), validate({ params: idParam, body: v.updateSemesterSchema }), c.updateSemester);
semesterRoutes.patch('/:id/current', authorize(ADMIN), validate({ params: idParam }), c.setCurrentSemester);
semesterRoutes.delete('/:id', authorize(ADMIN), validate({ params: idParam }), c.deleteSemester);

export const courseRoutes = Router();
courseRoutes.use(authenticate);
courseRoutes.get('/', authorize(...ALL), validate({ query: v.listCoursesQuery }), c.listCourses);
courseRoutes.post('/', authorize(ADMIN), validate({ body: v.createCourseSchema }), c.createCourse);
courseRoutes.get('/:id', authorize(...ALL), validate({ params: idParam }), c.getCourse);
courseRoutes.get('/:id/students', authorize(ADMIN, TEACHER), validate({ params: idParam, query: v.courseStudentsQuery }), c.getCourseStudents);
courseRoutes.patch('/:id', authorize(ADMIN), validate({ params: idParam, body: v.updateCourseSchema }), c.updateCourse);
courseRoutes.delete('/:id', authorize(ADMIN), validate({ params: idParam }), c.deleteCourse);

export const assignmentRoutes = Router();
assignmentRoutes.use(authenticate, authorize(ADMIN));
assignmentRoutes.get('/', validate({ query: v.listAssignmentsQuery }), c.listAssignments);
assignmentRoutes.post('/', validate({ body: v.createAssignmentSchema }), c.createAssignment);
assignmentRoutes.delete('/:id', validate({ params: idParam }), c.deleteAssignment);

export const enrollmentRoutes = Router();
enrollmentRoutes.use(authenticate);
enrollmentRoutes.get('/me', authorize(STUDENT), c.getMyEnrollments);
enrollmentRoutes.get('/', authorize(ADMIN), validate({ query: v.listEnrollmentsQuery }), c.listEnrollments);
enrollmentRoutes.post('/', authorize(ADMIN), validate({ body: v.createEnrollmentSchema }), c.createEnrollments);
enrollmentRoutes.patch('/:id/withdraw', authorize(ADMIN), validate({ params: idParam }), c.withdrawEnrollment);
