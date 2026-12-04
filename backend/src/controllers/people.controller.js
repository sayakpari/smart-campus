import * as students from '../services/student.service.js';
import * as teachers from '../services/teacher.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { sendList } from './crud.helpers.js';

// ---- Students ----
export const listStudents = (req, res) => sendList(req, res, students.listStudents);
export const createStudent = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Student created successfully', data: await students.createStudent(req.body, req.user) });
export const getStudent = async (req, res) => sendSuccess(res, { data: await students.getStudent(req.params.id) });
export const updateStudent = async (req, res) =>
  sendSuccess(res, { message: 'Student updated successfully', data: await students.updateStudent(req.params.id, req.body, req.user) });
export const archiveStudent = async (req, res) =>
  sendSuccess(res, { message: 'Student archived', data: await students.archiveStudent(req.params.id, req.user) });
export const restoreStudent = async (req, res) =>
  sendSuccess(res, { message: 'Student restored', data: await students.restoreStudent(req.params.id, req.user) });
export const setStudentStatus = async (req, res) =>
  sendSuccess(res, {
    message: req.body.isActive ? 'Student account activated' : 'Student account deactivated',
    data: await students.setStudentStatus(req.params.id, req.body.isActive, req.user),
  });
export const getMyStudentProfile = async (req, res) => sendSuccess(res, { data: await students.getStudentByUser(req.user.id) });
export const updateMyStudentProfile = async (req, res) =>
  sendSuccess(res, { message: 'Profile updated', data: await students.updateMyProfile(req.user.profileId, req.body) });

// ---- Teachers ----
export const listTeachers = (req, res) => sendList(req, res, teachers.listTeachers);
export const createTeacher = async (req, res) =>
  sendSuccess(res, { status: 201, message: 'Teacher created successfully', data: await teachers.createTeacher(req.body, req.user) });
export const getTeacher = async (req, res) => sendSuccess(res, { data: await teachers.getTeacher(req.params.id) });
export const updateTeacher = async (req, res) =>
  sendSuccess(res, { message: 'Teacher updated successfully', data: await teachers.updateTeacher(req.params.id, req.body, req.user) });
export const archiveTeacher = async (req, res) =>
  sendSuccess(res, { message: 'Teacher archived', data: await teachers.archiveTeacher(req.params.id, req.user) });
export const restoreTeacher = async (req, res) =>
  sendSuccess(res, { message: 'Teacher restored', data: await teachers.restoreTeacher(req.params.id, req.user) });
export const setTeacherStatus = async (req, res) =>
  sendSuccess(res, {
    message: req.body.isActive ? 'Teacher account activated' : 'Teacher account deactivated',
    data: await teachers.setTeacherStatus(req.params.id, req.body.isActive, req.user),
  });
export const getMyTeacherProfile = async (req, res) => sendSuccess(res, { data: await teachers.getTeacherByUser(req.user.id) });
export const updateMyTeacherProfile = async (req, res) =>
  sendSuccess(res, { message: 'Profile updated', data: await teachers.updateMyProfile(req.user.profileId, req.body) });
export const getMyCourses = async (req, res) =>
  sendSuccess(res, { data: await teachers.getMyCourses(req.user.profileId, req.validated?.query?.semester) });
export const getMyStudents = async (req, res) =>
  sendSuccess(res, { data: await teachers.getMyStudents(req.user.profileId, req.validated?.query || {}) });
