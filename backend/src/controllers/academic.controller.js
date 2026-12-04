import * as departments from '../services/department.service.js';
import * as semesters from '../services/semester.service.js';
import * as courses from '../services/course.service.js';
import * as assignments from '../services/assignment.service.js';
import * as enrollments from '../services/enrollment.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { sendList } from './crud.helpers.js';

export const listDepartments = (req, res) => sendList(req, res, departments.listDepartments);
export const createDepartment = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Department created successfully', data: await departments.createDepartment(req.body, req.user) });
export const getDepartment = async (req, res) => sendSuccess(res, { data: await departments.getDepartment(req.params.id) });
export const updateDepartment = async (req, res) =>
  sendSuccess(res, { message: 'Department updated successfully', data: await departments.updateDepartment(req.params.id, req.body, req.user) });
export const setDepartmentStatus = async (req, res) =>
  sendSuccess(res, { message: 'Department status updated', data: await departments.setDepartmentStatus(req.params.id, req.body.status, req.user) });
export const deleteDepartment = async (req, res) => {
  await departments.deleteDepartment(req.params.id, req.user);
  sendSuccess(res, { message: 'Department deleted' });
};

export const listSemesters = (req, res) => sendList(req, res, semesters.listSemesters);
export const createSemester = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Semester created successfully', data: await semesters.createSemester(req.body, req.user) });
export const getSemester = async (req, res) => sendSuccess(res, { data: await semesters.getSemester(req.params.id) });
export const updateSemester = async (req, res) =>
  sendSuccess(res, { message: 'Semester updated successfully', data: await semesters.updateSemester(req.params.id, req.body, req.user) });
export const setCurrentSemester = async (req, res) =>
  sendSuccess(res, { message: 'Current semester updated', data: await semesters.setCurrentSemester(req.params.id, req.user) });
export const deleteSemester = async (req, res) => {
  await semesters.deleteSemester(req.params.id, req.user);
  sendSuccess(res, { message: 'Semester deleted' });
};

export const listCourses = (req, res) => sendList(req, res, courses.listCourses, req.user);
export const createCourse = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Course created successfully', data: await courses.createCourse(req.body, req.user) });
export const getCourse = async (req, res) => sendSuccess(res, { data: await courses.getCourse(req.params.id, req.user) });
export const updateCourse = async (req, res) =>
  sendSuccess(res, { message: 'Course updated successfully', data: await courses.updateCourse(req.params.id, req.body, req.user) });
export const deleteCourse = async (req, res) => {
  await courses.deleteCourse(req.params.id, req.user);
  sendSuccess(res, { message: 'Course deleted' });
};
export const getCourseStudents = async (req, res) =>
  sendSuccess(res, { data: await courses.getCourseStudents(req.params.id, req.validated.query.semester, req.user) });

export const listAssignments = (req, res) => sendList(req, res, assignments.listAssignments);
export const createAssignment = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Teacher assigned to course', data: await assignments.createAssignment(req.body, req.user) });
export const deleteAssignment = async (req, res) => {
  await assignments.deleteAssignment(req.params.id, req.user);
  sendSuccess(res, { message: 'Assignment removed' });
};

export const listEnrollments = (req, res) => sendList(req, res, enrollments.listEnrollments);
export const createEnrollments = async (req, res) => {
  const result = await enrollments.enrollStudents(req.body, req.user);
  const status = result.enrolled ? 201 : 200;
  const message = result.enrolled
    ? `${result.enrolled} student(s) enrolled${result.skipped.length ? `, ${result.skipped.length} skipped` : ''}`
    : 'No students were enrolled';
  sendSuccess(res, { status, message, data: result });
};
export const withdrawEnrollment = async (req, res) =>
  sendSuccess(res, { message: 'Enrollment withdrawn', data: await enrollments.withdrawEnrollment(req.params.id, req.user) });
export const getMyEnrollments = async (req, res) => sendSuccess(res, { data: await enrollments.getMyEnrollments(req.user.profileId) });
