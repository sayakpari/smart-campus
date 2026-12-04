import { z } from 'zod';
import { objectId, optionalObjectId, paginationQuery, boolString, dateString } from './common.js';
import { ATTENDANCE_STATUS, EXAM_STATUS, EXAM_TYPES, ANNOUNCEMENT_AUDIENCE } from '../config/constants.js';

export const markAttendanceSchema = z
  .object({
    course: objectId,
    semester: objectId,
    date: dateString,
    records: z
      .array(
        z.object({
          student: objectId,
          status: z.enum(ATTENDANCE_STATUS),
          remarks: z.string().trim().max(300).optional().default(''),
        }).strict(),
      )
      .min(1, 'At least one attendance record is required')
      .max(500),
  })
  .strict();

export const attendanceSheetQuery = z.object({ course: objectId, semester: objectId, date: dateString });

export const correctAttendanceSchema = z
  .object({ status: z.enum(ATTENDANCE_STATUS), reason: z.string().trim().min(3, 'A reason is required').max(500) })
  .strict();

export const listAttendanceQuery = z.object({
  ...paginationQuery,
  course: optionalObjectId,
  semester: optionalObjectId,
  student: optionalObjectId,
  status: z.enum(ATTENDANCE_STATUS).optional(),
  from: dateString.optional(),
  to: dateString.optional(),
});

export const attendanceSummaryQuery = z.object({ course: objectId, semester: optionalObjectId, format: z.enum(['json', 'csv']).optional() });

const examBase = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.enum(EXAM_TYPES).optional(),
  course: objectId,
  semester: objectId,
  examDate: dateString,
  totalMarks: z.coerce.number().min(1).max(1000),
  passingMarks: z.coerce.number().min(0),
  status: z.enum(EXAM_STATUS).optional(),
  instructions: z.string().trim().max(2000).optional(),
});
export const createExamSchema = examBase.strict().refine((d) => d.passingMarks <= d.totalMarks, {
  message: 'Passing marks cannot exceed total marks',
  path: ['passingMarks'],
});
export const updateExamSchema = examBase.omit({ course: true, semester: true }).partial().strict();
export const listExamsQuery = z.object({
  ...paginationQuery,
  course: optionalObjectId,
  semester: optionalObjectId,
  status: z.enum(EXAM_STATUS).optional(),
  isPublished: boolString.optional(),
});

export const enterMarksSchema = z
  .object({
    marks: z
      .array(
        z.object({
          student: objectId,
          marksObtained: z.coerce.number().min(0, 'Marks cannot be negative'),
          isAbsent: z.boolean().optional().default(false),
          remarks: z.string().trim().max(300).optional().default(''),
        }).strict(),
      )
      .min(1)
      .max(500),
  })
  .strict();

export const correctionRequestSchema = z
  .object({ newMarks: z.coerce.number().min(0, 'Marks cannot be negative'), reason: z.string().trim().min(5, 'Please explain the correction').max(500) })
  .strict();

export const reviewCorrectionSchema = z
  .object({ decision: z.enum(['approved', 'rejected']), reviewNote: z.string().trim().max(500).optional() })
  .strict();

export const listResultsQuery = z.object({
  ...paginationQuery,
  examination: optionalObjectId,
  course: optionalObjectId,
  student: optionalObjectId,
  pendingCorrections: boolString.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

const announcementBase = z.object({
  title: z.string().trim().min(3).max(200),
  body: z.string().trim().min(3).max(5000),
  audience: z.enum(ANNOUNCEMENT_AUDIENCE).optional(),
  course: objectId.nullable().optional(),
  department: objectId.nullable().optional(),
  priority: z.enum(['normal', 'important', 'urgent']).optional(),
  publishAt: dateString.optional(),
  expiresAt: dateString.nullable().optional(),
});
const audienceRefine = (d) =>
  ((d.audience ?? 'all') !== 'course' || d.course) && (d.audience !== 'department' || d.department);
export const createAnnouncementSchema = announcementBase.strict().refine(audienceRefine, {
  message: 'A course or department must be selected for targeted announcements',
  path: ['audience'],
});
export const updateAnnouncementSchema = announcementBase.partial().strict();
export const listAnnouncementsQuery = z.object({
  ...paginationQuery,
  audience: z.enum(ANNOUNCEMENT_AUDIENCE).optional(),
  archived: boolString.optional(),
});

export const listNotificationsQuery = z.object({ ...paginationQuery, unread: boolString.optional() });

export const updateSettingsSchema = z
  .object({
    institutionName: z.string().trim().min(2).max(150).optional(),
    lateCountsAsPresent: z.boolean().optional(),
    minAttendancePercent: z.coerce.number().min(0).max(100).optional(),
    gradeScale: z
      .array(
        z.object({
          grade: z.string().trim().min(1).max(4),
          minPercent: z.coerce.number().min(0).max(100),
          gradePoint: z.coerce.number().min(0).max(10),
        }).strict(),
      )
      .min(2)
      .max(15)
      .refine((s) => s.some((g) => g.minPercent === 0), 'Grade scale must include a grade starting at 0%')
      .refine((s) => new Set(s.map((g) => g.minPercent)).size === s.length, 'Each grade must have a unique minimum percentage')
      .refine((s) => new Set(s.map((g) => g.grade)).size === s.length, 'Grade names must be unique')
      .optional(),
  })
  .strict();

export const reportQuery = z.object({
  semester: optionalObjectId,
  department: optionalObjectId,
  course: optionalObjectId,
  format: z.enum(['json', 'csv']).optional(),
});
