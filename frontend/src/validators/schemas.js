import { z } from 'zod';

const required = (label) => z.string().trim().min(1, `${label} is required`);
const email = z.string().trim().min(1, 'Email is required').email('Enter a valid email address');
const phone = z.string().trim().regex(/^([+\d][\d\s-]{6,19})?$/, 'Enter a valid phone number').optional().or(z.literal(''));
const pastDate = (label) => required(label).refine((v) => new Date(v) < new Date(), `${label} must be in the past`);

export const passwordRule = z
  .string()
  .min(8, 'At least 8 characters')
  .max(72, 'At most 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/\d/, 'Include a number');

export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, 'Current password is required'), newPassword: passwordRule, confirmPassword: z.string() })
  .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
  .refine((d) => d.newPassword !== d.currentPassword, { message: 'New password must be different', path: ['newPassword'] });

const studentBase = {
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  studentId: z.string().trim().regex(/^[A-Za-z0-9-]{3,20}$/, '3-20 letters, digits or dashes'),
  phone,
  dateOfBirth: pastDate('Date of birth'),
  gender: z.string().optional(),
  address: z.string().max(300).optional(),
  department: required('Department'),
  semester: z.coerce.number({ message: 'Semester is required' }).int().min(1, 'Min 1').max(12, 'Max 12'),
  admissionDate: required('Admission date'),
};
export const studentCreateSchema = z.object({ ...studentBase, password: passwordRule });
export const studentEditSchema = z.object(studentBase);

const teacherBase = {
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  employeeId: z.string().trim().regex(/^[A-Za-z0-9-]{3,20}$/, '3-20 letters, digits or dashes'),
  phone,
  department: required('Department'),
  designation: z.string().max(80).optional(),
  qualification: z.string().max(120).optional(),
  joiningDate: required('Joining date'),
};
export const teacherCreateSchema = z.object({ ...teacherBase, password: passwordRule });
export const teacherEditSchema = z.object(teacherBase);

export const departmentSchema = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9]{2,10}$/, '2-10 letters or digits'),
  name: z.string().trim().min(2, 'Name is required').max(120),
  description: z.string().max(1000).optional(),
  head: z.string().optional(),
});

export const semesterSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required').max(60),
    academicYear: z.string().trim().regex(/^\d{4}-\d{4}$/, 'Format: 2026-2027'),
    startDate: required('Start date'),
    endDate: required('End date'),
    status: z.enum(['upcoming', 'active', 'completed']),
    isCurrent: z.boolean().optional(),
  })
  .refine((d) => !d.startDate || !d.endDate || new Date(d.endDate) > new Date(d.startDate), { message: 'End date must be after start date', path: ['endDate'] });

export const courseSchema = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9-]{2,15}$/, '2-15 letters, digits or dashes'),
  title: z.string().trim().min(2, 'Title is required').max(150),
  department: required('Department'),
  credits: z.coerce.number({ message: 'Credits are required' }).min(0).max(10, 'Max 10'),
  semesterLevel: z.coerce.number({ message: 'Level is required' }).int().min(1).max(12),
  description: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
});

export const examSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required').max(150),
    type: z.string().optional(),
    course: required('Course'),
    semester: required('Semester'),
    examDate: required('Exam date'),
    totalMarks: z.coerce.number({ message: 'Total marks are required' }).min(1, 'Must be at least 1').max(1000),
    passingMarks: z.coerce.number({ message: 'Passing marks are required' }).min(0, 'Cannot be negative'),
    status: z.string().optional(),
    instructions: z.string().max(2000).optional(),
  })
  .refine((d) => d.passingMarks <= d.totalMarks, { message: 'Passing marks cannot exceed total marks', path: ['passingMarks'] });

export const announcementSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    body: z.string().trim().min(3, 'Message must be at least 3 characters').max(5000),
    audience: z.enum(['all', 'students', 'teachers', 'course', 'department']),
    course: z.string().optional(),
    department: z.string().optional(),
    priority: z.enum(['normal', 'important', 'urgent']),
    publishAt: z.string().optional(),
    expiresAt: z.string().optional(),
  })
  .refine((d) => d.audience !== 'course' || d.course, { message: 'Select a course', path: ['course'] })
  .refine((d) => d.audience !== 'department' || d.department, { message: 'Select a department', path: ['department'] })
  .refine((d) => !d.expiresAt || !d.publishAt || new Date(d.expiresAt) > new Date(d.publishAt), { message: 'Expiry must be after publish date', path: ['expiresAt'] });

/** Converts form values into the API payload: drops empty strings, converts dates to ISO. */
export function toPayload(values, { dates = [], nullable = [] } = {}) {
  const out = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === '' || v === undefined) {
      if (nullable.includes(k)) out[k] = null;
      continue;
    }
    out[k] = dates.includes(k) ? new Date(v).toISOString() : v;
  }
  return out;
}

/** Applies backend validation errors ({ field: 'body.x' }) to react-hook-form fields. */
export function applyServerErrors(setError, errors = []) {
  errors.forEach((e) => {
    const field = String(e.field || '').replace(/^body\./, '');
    if (field) setError(field, { type: 'server', message: e.message });
  });
}
