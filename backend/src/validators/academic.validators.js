import { z } from 'zod';
import { objectId, optionalObjectId, paginationQuery, boolString, dateString } from './common.js';

export const createDepartmentSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,10}$/, 'Code must be 2-10 letters or digits'),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1000).optional(),
    head: objectId.nullable().optional(),
  })
  .strict();
export const updateDepartmentSchema = createDepartmentSchema.partial().strict();
export const departmentStatusSchema = z.object({ status: z.enum(['active', 'inactive']) }).strict();
export const listDepartmentsQuery = z.object({ ...paginationQuery, status: z.enum(['active', 'inactive']).optional() });

const semesterBase = z.object({
  name: z.string().trim().min(2).max(60),
  academicYear: z.string().trim().regex(/^\d{4}-\d{4}$/, 'Academic year must look like 2026-2027'),
  startDate: dateString,
  endDate: dateString,
  status: z.enum(['upcoming', 'active', 'completed']).optional(),
  isCurrent: z.boolean().optional(),
});
export const createSemesterSchema = semesterBase.strict().refine((d) => d.endDate > d.startDate, { message: 'End date must be after start date', path: ['endDate'] });
export const updateSemesterSchema = semesterBase.partial().strict();
export const listSemestersQuery = z.object({ ...paginationQuery, status: z.enum(['upcoming', 'active', 'completed']).optional() });

export const createCourseSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,15}$/, 'Code must be 2-15 letters, digits or dashes'),
    title: z.string().trim().min(2).max(150),
    department: objectId,
    credits: z.coerce.number().min(0).max(10),
    semesterLevel: z.coerce.number().int().min(1).max(12),
    description: z.string().trim().max(2000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();
export const updateCourseSchema = createCourseSchema.partial().strict();
export const listCoursesQuery = z.object({
  ...paginationQuery,
  department: optionalObjectId,
  semesterLevel: z.coerce.number().int().min(1).max(12).optional(),
  isActive: boolString.optional(),
});
export const courseStudentsQuery = z.object({ semester: optionalObjectId });

export const createAssignmentSchema = z.object({ teacher: objectId, course: objectId, semester: objectId }).strict();
export const listAssignmentsQuery = z.object({
  ...paginationQuery,
  teacher: optionalObjectId,
  course: optionalObjectId,
  semester: optionalObjectId,
});

export const createEnrollmentSchema = z
  .object({
    course: objectId,
    semester: objectId,
    students: z.array(objectId).min(1, 'Select at least one student').max(200),
  })
  .strict();
export const listEnrollmentsQuery = z.object({
  ...paginationQuery,
  student: optionalObjectId,
  course: optionalObjectId,
  semester: optionalObjectId,
  status: z.enum(['enrolled', 'withdrawn', 'completed']).optional(),
});
