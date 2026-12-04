import { z } from 'zod';
import { objectId, optionalObjectId, paginationQuery, boolString, dateString, password, email, phone } from './common.js';

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);
const gender = z.enum(['male', 'female', 'other', 'prefer_not_to_say']).nullable().optional();

export const createStudentSchema = z
  .object({
    fullName: name,
    email,
    password,
    studentId: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, 'Student ID must be 3-20 letters, digits or dashes'),
    phone: phone.optional(),
    dateOfBirth: dateString.refine((d) => d < new Date(), 'Date of birth must be in the past'),
    gender,
    address: z.string().trim().max(300).optional(),
    department: objectId,
    semester: z.coerce.number().int().min(1).max(12),
    admissionDate: dateString,
  })
  .strict();

export const updateStudentSchema = createStudentSchema.omit({ password: true }).partial().strict();

export const updateMyStudentProfileSchema = z.object({ phone: phone.optional(), address: z.string().trim().max(300).optional() }).strict();

export const listStudentsQuery = z.object({
  ...paginationQuery,
  department: optionalObjectId,
  semester: z.coerce.number().int().min(1).max(12).optional(),
  archived: boolString.optional(),
  isActive: boolString.optional(),
});

export const createTeacherSchema = z
  .object({
    fullName: name,
    email,
    password,
    employeeId: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, 'Employee ID must be 3-20 letters, digits or dashes'),
    phone: phone.optional(),
    department: objectId,
    designation: z.string().trim().max(80).optional(),
    qualification: z.string().trim().max(120).optional(),
    joiningDate: dateString,
  })
  .strict();

export const updateTeacherSchema = createTeacherSchema.omit({ password: true }).partial().strict();

export const updateMyTeacherProfileSchema = z
  .object({ phone: phone.optional(), qualification: z.string().trim().max(120).optional() })
  .strict();

export const listTeachersQuery = z.object({
  ...paginationQuery,
  department: optionalObjectId,
  archived: boolString.optional(),
  isActive: boolString.optional(),
});

export const statusSchema = z.object({ isActive: z.boolean() }).strict();
