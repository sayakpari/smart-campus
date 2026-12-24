/**
 * OpenAPI 3.0 specification for the Smart Campus API.
 * Built from a compact route table to keep it readable and in sync with the routers.
 * Served at GET /api/v1/docs (Swagger UI) and GET /api/v1/docs.json.
 */

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB ObjectId' };
const q = (name, type = 'string', description, extra = {}) => ({ name, in: 'query', required: false, schema: { type, ...extra }, description });
const pageParams = [q('page', 'integer', 'Page number (1-based)'), q('limit', 'integer', 'Page size (max 100)'), q('sort', 'string', 'Field to sort by, prefix with - for descending'), q('search', 'string', 'Free-text search')];
const csv = q('format', 'string', 'Set to csv to download a CSV file', { enum: ['json', 'csv'] });

const errorResponses = {
  400: { description: 'Validation failed', content: { 'application/json': { schema: ref('Error') } } },
  401: { description: 'Not authenticated', content: { 'application/json': { schema: ref('Error') } } },
  403: { description: 'Forbidden for this role / resource', content: { 'application/json': { schema: ref('Error') } } },
  404: { description: 'Not found', content: { 'application/json': { schema: ref('Error') } } },
};

/** [method, path, tag, summary, roles, { params, body, success, extraErrors }] */
const routes = [
  ['get', '/health', 'System', 'Health check (includes database connectivity)', 'Public', { noAuth: true }],

  ['post', '/auth/login', 'Auth', 'Log in with email and password. Sets an HttpOnly refresh-token cookie and returns a short-lived access token.', 'Public', { noAuth: true, body: 'LoginRequest', success: 'AuthResponse', extraErrors: { 429: 'Too many failed attempts' } }],
  ['post', '/auth/refresh', 'Auth', 'Rotate the refresh-token cookie and obtain a new access token. Requires header X-Requested-With: XMLHttpRequest.', 'Cookie', { noAuth: true, success: 'AuthResponse' }],
  ['post', '/auth/logout', 'Auth', 'Revoke the current refresh token and clear the cookie. Requires header X-Requested-With: XMLHttpRequest.', 'Cookie', { noAuth: true }],
  ['get', '/auth/me', 'Auth', 'Current user with role profile', 'Any'],
  ['patch', '/auth/change-password', 'Auth', 'Change own password (revokes all sessions)', 'Any', { body: 'ChangePasswordRequest' }],

  ['get', '/students', 'Students', 'List students', 'ADMIN', { params: [...pageParams, q('department'), q('semester', 'integer'), q('archived', 'boolean'), q('isActive', 'boolean')], list: 'Student' }],
  ['post', '/students', 'Students', 'Create student (creates the login account and profile in one transaction)', 'ADMIN', { body: 'StudentCreate', success: 'Student', extraErrors: { 409: 'Email or student ID already exists' } }],
  ['get', '/students/me', 'Students', 'Own student profile', 'STUDENT', { success: 'Student' }],
  ['patch', '/students/me', 'Students', 'Update own phone/address', 'STUDENT', { body: 'StudentSelfUpdate', success: 'Student' }],
  ['get', '/students/{id}', 'Students', 'Student details with enrollments', 'ADMIN', { params: [idParam], success: 'Student' }],
  ['patch', '/students/{id}', 'Students', 'Update student', 'ADMIN', { params: [idParam], body: 'StudentUpdate', success: 'Student' }],
  ['patch', '/students/{id}/archive', 'Students', 'Archive student (deactivates login, withdraws enrollments)', 'ADMIN', { params: [idParam] }],
  ['patch', '/students/{id}/restore', 'Students', 'Restore archived student', 'ADMIN', { params: [idParam] }],
  ['patch', '/students/{id}/status', 'Students', 'Activate / deactivate account', 'ADMIN', { params: [idParam], body: 'StatusRequest' }],

  ['get', '/teachers', 'Teachers', 'List teachers', 'ADMIN', { params: [...pageParams, q('department'), q('archived', 'boolean'), q('isActive', 'boolean')], list: 'Teacher' }],
  ['post', '/teachers', 'Teachers', 'Create teacher', 'ADMIN', { body: 'TeacherCreate', success: 'Teacher', extraErrors: { 409: 'Email or employee ID already exists' } }],
  ['get', '/teachers/me', 'Teachers', 'Own teacher profile', 'TEACHER', { success: 'Teacher' }],
  ['patch', '/teachers/me', 'Teachers', 'Update own phone/qualification', 'TEACHER'],
  ['get', '/teachers/me/courses', 'Teachers', 'Assigned courses with enrolled counts', 'TEACHER', { params: [q('semester')] }],
  ['get', '/teachers/me/students', 'Teachers', 'Students enrolled in assigned courses', 'TEACHER', { params: [q('course'), q('semester'), q('search')] }],
  ['get', '/teachers/{id}', 'Teachers', 'Teacher details with assignments', 'ADMIN', { params: [idParam], success: 'Teacher' }],
  ['patch', '/teachers/{id}', 'Teachers', 'Update teacher', 'ADMIN', { params: [idParam], body: 'TeacherUpdate' }],
  ['patch', '/teachers/{id}/archive', 'Teachers', 'Archive teacher', 'ADMIN', { params: [idParam] }],
  ['patch', '/teachers/{id}/restore', 'Teachers', 'Restore teacher', 'ADMIN', { params: [idParam] }],
  ['patch', '/teachers/{id}/status', 'Teachers', 'Activate / deactivate account', 'ADMIN', { params: [idParam], body: 'StatusRequest' }],

  ['get', '/departments', 'Departments', 'List departments with counts', 'Any', { params: [...pageParams, q('status', 'string', '', { enum: ['active', 'inactive'] })], list: 'Department' }],
  ['post', '/departments', 'Departments', 'Create department', 'ADMIN', { body: 'DepartmentCreate', success: 'Department' }],
  ['get', '/departments/{id}', 'Departments', 'Department details', 'ADMIN', { params: [idParam] }],
  ['patch', '/departments/{id}', 'Departments', 'Update department (incl. head)', 'ADMIN', { params: [idParam], body: 'DepartmentCreate' }],
  ['patch', '/departments/{id}/status', 'Departments', 'Activate / deactivate department', 'ADMIN', { params: [idParam] }],
  ['delete', '/departments/{id}', 'Departments', 'Delete department (only when no dependent records exist)', 'ADMIN', { params: [idParam], extraErrors: { 409: 'Department has dependent records' } }],

  ['get', '/semesters', 'Semesters', 'List academic semesters', 'Any', { params: pageParams, list: 'Semester' }],
  ['post', '/semesters', 'Semesters', 'Create semester', 'ADMIN', { body: 'Semester' }],
  ['get', '/semesters/{id}', 'Semesters', 'Get semester', 'Any', { params: [idParam] }],
  ['patch', '/semesters/{id}', 'Semesters', 'Update semester', 'ADMIN', { params: [idParam], body: 'Semester' }],
  ['patch', '/semesters/{id}/current', 'Semesters', 'Mark as current semester', 'ADMIN', { params: [idParam] }],
  ['delete', '/semesters/{id}', 'Semesters', 'Delete semester (only when unused)', 'ADMIN', { params: [idParam] }],

  ['get', '/courses', 'Courses', 'List courses (teachers/students see only their own)', 'Any', { params: [...pageParams, q('department'), q('semesterLevel', 'integer'), q('isActive', 'boolean')], list: 'Course' }],
  ['post', '/courses', 'Courses', 'Create course', 'ADMIN', { body: 'Course' }],
  ['get', '/courses/{id}', 'Courses', 'Course details with assignments', 'Any (scoped)', { params: [idParam] }],
  ['get', '/courses/{id}/students', 'Courses', 'Enrolled students for a semester', 'ADMIN, assigned TEACHER', { params: [idParam, q('semester')] }],
  ['patch', '/courses/{id}', 'Courses', 'Update course', 'ADMIN', { params: [idParam], body: 'Course' }],
  ['delete', '/courses/{id}', 'Courses', 'Delete course (only when unused)', 'ADMIN', { params: [idParam] }],

  ['get', '/course-assignments', 'Course assignments', 'List teacher-course assignments', 'ADMIN', { params: [...pageParams, q('teacher'), q('course'), q('semester')] }],
  ['post', '/course-assignments', 'Course assignments', 'Assign teacher to course for a semester', 'ADMIN', { body: 'AssignmentCreate' }],
  ['delete', '/course-assignments/{id}', 'Course assignments', 'Remove assignment', 'ADMIN', { params: [idParam] }],

  ['get', '/enrollments', 'Enrollments', 'List enrollments', 'ADMIN', { params: [...pageParams, q('student'), q('course'), q('semester'), q('status')] }],
  ['post', '/enrollments', 'Enrollments', 'Enroll one or many students (eligibility validated, duplicates skipped)', 'ADMIN', { body: 'EnrollmentCreate' }],
  ['get', '/enrollments/me', 'Enrollments', 'Own enrollments', 'STUDENT'],
  ['patch', '/enrollments/{id}/withdraw', 'Enrollments', 'Withdraw enrollment', 'ADMIN', { params: [idParam] }],

  ['post', '/attendance', 'Attendance', 'Mark attendance for a course session (assigned teacher only; no future dates; enrolled students only; no duplicates)', 'TEACHER', { body: 'AttendanceMark', extraErrors: { 409: 'Already marked for that date' } }],
  ['get', '/attendance', 'Attendance', 'Attendance history (scoped by role)', 'Any (scoped)', { params: [...pageParams, q('course'), q('semester'), q('student'), q('status'), q('from', 'string', 'ISO date'), q('to', 'string', 'ISO date')] }],
  ['get', '/attendance/sheet', 'Attendance', 'Roster with existing statuses for a course/date', 'ADMIN, assigned TEACHER', { params: [q('course'), q('semester'), q('date')] }],
  ['get', '/attendance/summary', 'Attendance', 'Per-student attendance percentages for a course', 'ADMIN, assigned TEACHER', { params: [q('course'), q('semester'), csv] }],
  ['get', '/attendance/me/summary', 'Attendance', 'Own attendance percentage per course', 'STUDENT', { params: [q('semester')] }],
  ['get', '/attendance/students/{id}/summary', 'Attendance', 'Attendance summary of a student', 'ADMIN, TEACHER (own courses)', { params: [idParam] }],
  ['patch', '/attendance/{id}', 'Attendance', 'Correct a record (reason required, audited)', 'ADMIN, assigned TEACHER', { params: [idParam], body: 'AttendanceCorrection' }],

  ['get', '/examinations', 'Examinations', 'List examinations (scoped by role)', 'Any (scoped)', { params: [...pageParams, q('course'), q('semester'), q('status'), q('isPublished', 'boolean')], list: 'Examination' }],
  ['post', '/examinations', 'Examinations', 'Create examination', 'ADMIN, assigned TEACHER', { body: 'Examination' }],
  ['get', '/examinations/{id}', 'Examinations', 'Get examination', 'Any (scoped)', { params: [idParam] }],
  ['patch', '/examinations/{id}', 'Examinations', 'Update examination', 'ADMIN, assigned TEACHER', { params: [idParam], body: 'Examination' }],
  ['delete', '/examinations/{id}', 'Examinations', 'Delete examination (only before marks exist)', 'ADMIN, assigned TEACHER', { params: [idParam] }],
  ['get', '/examinations/{id}/marks', 'Examinations', 'Marks sheet (enrolled students + entered marks)', 'ADMIN, assigned TEACHER', { params: [idParam] }],
  ['post', '/examinations/{id}/marks', 'Examinations', 'Enter / update marks before publication (0 <= marks <= total)', 'assigned TEACHER', { params: [idParam], body: 'MarksEntry' }],
  ['post', '/examinations/{id}/publish', 'Examinations', 'Publish results (transaction) and notify students', 'ADMIN', { params: [idParam] }],

  ['get', '/results', 'Results', 'List results. Students only receive their own published results.', 'Any (scoped)', { params: [...pageParams, q('examination'), q('course'), q('student'), q('pendingCorrections', 'boolean'), csv], list: 'Result' }],
  ['get', '/results/me', 'Results', 'Own published results grouped by course', 'STUDENT'],
  ['post', '/results/{id}/corrections', 'Results', 'Correction of a published result: teacher creates pending request, admin applies immediately', 'ADMIN, assigned TEACHER', { params: [idParam], body: 'CorrectionRequest' }],
  ['patch', '/results/{id}/corrections/{correctionId}', 'Results', 'Approve or reject a pending correction', 'ADMIN', { params: [idParam, { name: 'correctionId', in: 'path', required: true, schema: { type: 'string' } }], body: 'CorrectionReview' }],

  ['get', '/announcements/feed', 'Announcements', 'Announcements visible to the current user', 'Any', { params: pageParams, list: 'Announcement' }],
  ['get', '/announcements', 'Announcements', 'Manage list (teachers see only their own)', 'ADMIN, TEACHER', { params: [...pageParams, q('audience'), q('archived', 'boolean')] }],
  ['post', '/announcements', 'Announcements', 'Create announcement (teachers: own courses only). Notifies targeted users.', 'ADMIN, TEACHER', { body: 'Announcement' }],
  ['patch', '/announcements/{id}', 'Announcements', 'Update announcement', 'ADMIN, owner', { params: [idParam], body: 'Announcement' }],
  ['patch', '/announcements/{id}/archive', 'Announcements', 'Archive announcement', 'ADMIN, owner', { params: [idParam] }],
  ['patch', '/announcements/{id}/restore', 'Announcements', 'Restore announcement', 'ADMIN, owner', { params: [idParam] }],
  ['delete', '/announcements/{id}', 'Announcements', 'Delete announcement', 'ADMIN, owner', { params: [idParam] }],

  ['get', '/notifications', 'Notifications', 'Own notifications (meta.unreadCount included)', 'Any', { params: [...pageParams, q('unread', 'boolean')] }],
  ['get', '/notifications/unread-count', 'Notifications', 'Unread count', 'Any'],
  ['patch', '/notifications/read-all', 'Notifications', 'Mark all as read', 'Any'],
  ['patch', '/notifications/{id}/read', 'Notifications', 'Mark one as read', 'Any (owner)', { params: [idParam] }],
  ['delete', '/notifications/{id}', 'Notifications', 'Delete notification', 'Any (owner)', { params: [idParam] }],

  ['get', '/reports/dashboard', 'Reports', 'Role-specific dashboard data', 'Any'],
  ['get', '/reports/departments', 'Reports', 'Department statistics', 'ADMIN', { params: [csv] }],
  ['get', '/reports/enrollments', 'Reports', 'Course enrollment statistics', 'ADMIN', { params: [q('semester'), q('department'), csv] }],
  ['get', '/reports/attendance', 'Reports', 'Attendance report per course', 'ADMIN', { params: [q('semester'), q('department'), q('course'), csv] }],
  ['get', '/reports/examinations', 'Reports', 'Examination performance and pass percentage', 'ADMIN, TEACHER', { params: [q('semester'), q('department'), q('course'), csv] }],
  ['get', '/reports/students', 'Reports', 'Student statistics', 'ADMIN'],
  ['get', '/reports/grades', 'Reports', 'Grade distribution of published results', 'ADMIN'],

  ['get', '/settings', 'Settings', 'Institution settings (grade scale, attendance rules)', 'Any'],
  ['put', '/settings', 'Settings', 'Update settings', 'ADMIN', { body: 'Settings' }],
  ['get', '/audit-logs', 'Settings', 'Administrative audit trail', 'ADMIN', { params: pageParams }],
];

function buildPaths() {
  const paths = {};
  for (const [method, path, tag, summary, roles, opts = {}] of routes) {
    const op = {
      tags: [tag],
      summary,
      description: `**Required role:** ${roles}`,
      parameters: opts.params || [],
      responses: {
        [method === 'post' && opts.body ? 201 : 200]: {
          description: 'Success',
          content: {
            'application/json': {
              schema: opts.list
                ? { allOf: [ref('Success'), { properties: { data: { type: 'array', items: ref(opts.list) }, meta: ref('PageMeta') } }] }
                : opts.success
                  ? { allOf: [ref('Success'), { properties: { data: ref(opts.success) } }] }
                  : ref('Success'),
            },
          },
        },
        ...errorResponses,
        ...Object.fromEntries(Object.entries(opts.extraErrors || {}).map(([k, d]) => [k, { description: d, content: { 'application/json': { schema: ref('Error') } } }])),
      },
    };
    if (opts.noAuth) op.security = [];
    if (opts.body) op.requestBody = { required: true, content: { 'application/json': { schema: ref(opts.body) } } };
    paths[path] = paths[path] || {};
    paths[path][method] = op;
  }
  return paths;
}

const str = { type: 'string' };
const id = { type: 'string', example: '665f1c2b9d3e4a0012345678' };
const date = { type: 'string', format: 'date-time' };
const num = { type: 'number' };
const bool = { type: 'boolean' };

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Smart Campus - University Management System API',
    version: '1.0.0',
    description:
      'REST API for Smart Campus. All responses use `{ success, message, data, meta? }` on success and `{ success: false, message, errors[] }` on failure.\n\n' +
      'Authentication: obtain an access token from `POST /auth/login` and send it as `Authorization: Bearer <token>`. ' +
      'Access tokens are short-lived; the browser refreshes them via `POST /auth/refresh` using the HttpOnly refresh cookie.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Success: { type: 'object', properties: { success: { type: 'boolean', example: true }, message: str, data: { type: 'object' } } },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false }, message: { type: 'string', example: 'Validation failed' },
          errors: { type: 'array', items: { type: 'object', properties: { field: str, message: str } } },
        },
      },
      PageMeta: { type: 'object', properties: { page: num, limit: num, total: num, totalPages: num } },
      LoginRequest: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', example: 'admin@smartcampus.example' }, password: { type: 'string', example: 'Password@123' } } },
      ChangePasswordRequest: { type: 'object', required: ['currentPassword', 'newPassword'], properties: { currentPassword: str, newPassword: { type: 'string', description: 'Min 8 chars, upper, lower and digit' } } },
      AuthResponse: { type: 'object', properties: { accessToken: str, user: { type: 'object', properties: { id, name: str, email: str, role: { type: 'string', enum: ['ADMIN', 'TEACHER', 'STUDENT'] }, profile: { type: 'object' } } } } },
      StatusRequest: { type: 'object', required: ['isActive'], properties: { isActive: bool } },
      StudentCreate: {
        type: 'object', required: ['fullName', 'email', 'password', 'studentId', 'dateOfBirth', 'department', 'semester', 'admissionDate'],
        properties: { fullName: str, email: str, password: str, studentId: { type: 'string', example: 'CS23001' }, phone: str, dateOfBirth: date, gender: { type: 'string', enum: ['male', 'female', 'other', 'prefer_not_to_say'], nullable: true }, address: str, department: id, semester: { type: 'integer', minimum: 1, maximum: 12 }, admissionDate: date },
      },
      StudentUpdate: { type: 'object', description: 'Any StudentCreate field except password' },
      StudentSelfUpdate: { type: 'object', properties: { phone: str, address: str } },
      Student: { type: 'object', properties: { _id: id, studentId: str, fullName: str, phone: str, dateOfBirth: date, gender: str, address: str, semester: num, admissionDate: date, isArchived: bool, department: { type: 'object' }, user: { type: 'object', properties: { email: str, isActive: bool } } } },
      TeacherCreate: { type: 'object', required: ['fullName', 'email', 'password', 'employeeId', 'department', 'joiningDate'], properties: { fullName: str, email: str, password: str, employeeId: { type: 'string', example: 'EMP010' }, phone: str, department: id, designation: str, qualification: str, joiningDate: date } },
      TeacherUpdate: { type: 'object', description: 'Any TeacherCreate field except password' },
      Teacher: { type: 'object', properties: { _id: id, employeeId: str, fullName: str, phone: str, designation: str, qualification: str, joiningDate: date, isArchived: bool, department: { type: 'object' }, user: { type: 'object' } } },
      DepartmentCreate: { type: 'object', required: ['code', 'name'], properties: { code: { type: 'string', example: 'CSE' }, name: str, description: str, head: { ...id, nullable: true } } },
      Department: { type: 'object', properties: { _id: id, code: str, name: str, description: str, status: { type: 'string', enum: ['active', 'inactive'] }, head: { type: 'object' }, counts: { type: 'object' } } },
      Semester: { type: 'object', required: ['name', 'academicYear', 'startDate', 'endDate'], properties: { name: { type: 'string', example: 'Fall' }, academicYear: { type: 'string', example: '2026-2027' }, startDate: date, endDate: date, status: { type: 'string', enum: ['upcoming', 'active', 'completed'] }, isCurrent: bool } },
      Course: { type: 'object', required: ['code', 'title', 'department', 'credits', 'semesterLevel'], properties: { code: { type: 'string', example: 'CS201' }, title: str, department: id, credits: num, semesterLevel: { type: 'integer' }, description: str, isActive: bool } },
      AssignmentCreate: { type: 'object', required: ['teacher', 'course', 'semester'], properties: { teacher: id, course: id, semester: id } },
      EnrollmentCreate: { type: 'object', required: ['course', 'semester', 'students'], properties: { course: id, semester: id, students: { type: 'array', items: id } } },
      AttendanceMark: {
        type: 'object', required: ['course', 'semester', 'date', 'records'],
        properties: { course: id, semester: id, date: { type: 'string', example: '2026-12-01' }, records: { type: 'array', items: { type: 'object', properties: { student: id, status: { type: 'string', enum: ['present', 'absent', 'late'] }, remarks: str } } } },
      },
      AttendanceCorrection: { type: 'object', required: ['status', 'reason'], properties: { status: { type: 'string', enum: ['present', 'absent', 'late'] }, reason: str } },
      Examination: { type: 'object', required: ['title', 'course', 'semester', 'examDate', 'totalMarks', 'passingMarks'], properties: { title: str, type: { type: 'string', enum: ['quiz', 'assignment', 'midterm', 'final', 'practical', 'other'] }, course: id, semester: id, examDate: date, totalMarks: num, passingMarks: num, status: { type: 'string', enum: ['scheduled', 'completed', 'cancelled'] }, instructions: str, isPublished: bool } },
      MarksEntry: { type: 'object', required: ['marks'], properties: { marks: { type: 'array', items: { type: 'object', properties: { student: id, marksObtained: num, isAbsent: bool, remarks: str } } } } },
      Result: { type: 'object', properties: { _id: id, marksObtained: num, percentage: num, grade: str, gradePoint: num, isPass: bool, isPublished: bool, student: { type: 'object' }, examination: { type: 'object' }, course: { type: 'object' } } },
      CorrectionRequest: { type: 'object', required: ['newMarks', 'reason'], properties: { newMarks: num, reason: str } },
      CorrectionReview: { type: 'object', required: ['decision'], properties: { decision: { type: 'string', enum: ['approved', 'rejected'] }, reviewNote: str } },
      Announcement: { type: 'object', required: ['title', 'body'], properties: { title: str, body: str, audience: { type: 'string', enum: ['all', 'students', 'teachers', 'course', 'department'] }, course: id, department: id, priority: { type: 'string', enum: ['normal', 'important', 'urgent'] }, publishAt: date, expiresAt: date } },
      Settings: { type: 'object', properties: { institutionName: str, lateCountsAsPresent: bool, minAttendancePercent: num, gradeScale: { type: 'array', items: { type: 'object', properties: { grade: str, minPercent: num, gradePoint: num } } } } },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: buildPaths(),
};

export const routeTable = routes;
