export const ROLES = Object.freeze({ ADMIN: 'ADMIN', TEACHER: 'TEACHER', STUDENT: 'STUDENT' });

export const ATTENDANCE_STATUS = Object.freeze(['present', 'absent', 'late']);
export const EXAM_TYPES = Object.freeze(['quiz', 'assignment', 'midterm', 'final', 'practical', 'other']);
export const EXAM_STATUS = Object.freeze(['scheduled', 'completed', 'cancelled']);
export const ANNOUNCEMENT_AUDIENCE = Object.freeze(['all', 'students', 'teachers', 'course', 'department']);
export const NOTIFICATION_TYPES = Object.freeze(['announcement', 'result', 'attendance', 'enrollment', 'account', 'system']);

// Default grade scale; the live scale is stored in the settings collection and editable by admins.
export const DEFAULT_GRADE_SCALE = Object.freeze([
  { grade: 'A+', minPercent: 90, gradePoint: 10 },
  { grade: 'A', minPercent: 80, gradePoint: 9 },
  { grade: 'B+', minPercent: 70, gradePoint: 8 },
  { grade: 'B', minPercent: 60, gradePoint: 7 },
  { grade: 'C', minPercent: 50, gradePoint: 6 },
  { grade: 'D', minPercent: 40, gradePoint: 5 },
  { grade: 'F', minPercent: 0, gradePoint: 0 },
]);

export const PAGINATION = Object.freeze({ DEFAULT_LIMIT: 10, MAX_LIMIT: 100 });
