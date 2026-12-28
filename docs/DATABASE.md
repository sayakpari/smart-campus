# Database Design

Smart Campus uses **MongoDB** (Atlas in production) through **Mongoose 9**. Authentication data is kept separate from academic profile data; every relationship is an `ObjectId` reference, and duplicated data is limited to two documented, service-maintained fields.

## Entity relationship diagram

```mermaid
erDiagram
    USER ||--o| STUDENT : "has profile"
    USER ||--o| TEACHER : "has profile"
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDIT_LOG : performs
    DEPARTMENT ||--o{ STUDENT : contains
    DEPARTMENT ||--o{ TEACHER : employs
    DEPARTMENT ||--o{ COURSE : offers
    TEACHER |o--o| DEPARTMENT : heads
    TEACHER ||--o{ COURSE_ASSIGNMENT : "is assigned"
    COURSE ||--o{ COURSE_ASSIGNMENT : "taught via"
    SEMESTER ||--o{ COURSE_ASSIGNMENT : during
    STUDENT ||--o{ ENROLLMENT : has
    COURSE ||--o{ ENROLLMENT : has
    SEMESTER ||--o{ ENROLLMENT : during
    STUDENT ||--o{ ATTENDANCE : "is marked"
    COURSE ||--o{ ATTENDANCE : for
    TEACHER ||--o{ ATTENDANCE : marks
    SEMESTER ||--o{ ATTENDANCE : during
    COURSE ||--o{ EXAMINATION : has
    SEMESTER ||--o{ EXAMINATION : during
    EXAMINATION ||--o{ RESULT : produces
    STUDENT ||--o{ RESULT : receives
    COURSE |o--o{ ANNOUNCEMENT : "targeted by"
    DEPARTMENT |o--o{ ANNOUNCEMENT : "targeted by"
    USER ||--o{ ANNOUNCEMENT : creates
```

## Collections

| # | Collection | Purpose | Key references |
|---|---|---|---|
| 1 | `users` | Login identity: name, email, bcrypt hash, role, active flag, refresh-token sessions | — |
| 2 | `students` | Student profile (student ID, DOB, department, semester, admission) | `user`, `department` |
| 3 | `teachers` | Teacher profile (employee ID, designation, department) | `user`, `department` |
| 4 | `departments` | Code, name, description, head, status | `head → teachers` |
| 5 | `courses` | Code, title, credits, programme semester level | `department` |
| 6 | `semesters` | Academic term (`name` + `academicYear`), dates, status, current flag | — |
| 7 | `courseAssignments` | Teacher teaches course in a semester | `teacher`, `course`, `semester` |
| 8 | `enrollments` | Student takes course in a semester (`enrolled` / `withdrawn` / `completed`) | `student`, `course`, `semester` |
| 9 | `attendance` | One record per student/course/day with correction history | `student`, `course`, `semester`, `teacher` |
| 10 | `examinations` | Exam definition, marks thresholds, publication state | `course`, `semester` |
| 11 | `results` | Marks, percentage, grade, pass flag, correction workflow | `examination`, `student`, `course` |
| 12 | `announcements` | Targeted notices with publish/expiry dates | `course?`, `department?`, `createdBy` |
| 13 | `notifications` | In-app notifications with read state | `user`, `announcement?` |
| + | `settings` | Singleton: grade scale, attendance rules, institution name | — |
| + | `auditLogs` | Administrative audit trail | `actor → users` |

`settings` and `auditLogs` were added beyond the 13 required collections to make grade thresholds configurable (instead of hard-coding them) and to satisfy the audit requirement.

### Deliberate denormalisation

| Field | Why | How it stays consistent |
|---|---|---|
| `students.fullName`, `teachers.fullName` | Indexed search/sort on lists without joining `users` | Updated in the same transaction as `users.name` (`student.service.updateStudent`, `teacher.service.updateTeacher`) |
| `results.isPublished` | Students' result queries filter on a single indexed field | Flipped together with `examinations.isPublished` inside the publish transaction |
| `results.course` | Course-wise result reports without joining examinations | Copied from the examination when marks are entered; exams cannot change course |

## Indexes

| Collection | Index | Type | Purpose |
|---|---|---|---|
| users | `email` | unique | Login / unique account email |
| users | `role, isActive` | | Role-based recipient queries |
| students | `user` | unique | One profile per account |
| students | `studentId` | unique | Unique student ID |
| students | `department, semester, isArchived` | compound | List filters |
| students | `fullName` | | Search / sort |
| teachers | `user`, `employeeId` | unique | One profile per account, unique employee ID |
| teachers | `department, isArchived` | compound | List filters |
| departments | `code` | unique | Unique department code |
| courses | `code` | unique | Unique course code |
| courses | `department, semesterLevel, isActive` | compound | Catalogue filters |
| semesters | `name, academicYear` | unique compound | No duplicate terms |
| courseAssignments | `course, semester, teacher` | unique compound | No duplicate assignment |
| courseAssignments | `teacher, semester` | compound | "My courses" |
| enrollments | `student, course, semester` | **unique compound** | Prevents duplicate enrollment |
| enrollments | `course, semester, status` | compound | Class rosters |
| attendance | `student, course, date` | **unique compound** | Prevents duplicate attendance per day |
| attendance | `course, date` / `student, semester` | compound | Sheets and summaries |
| examinations | `course, semester, examDate` | compound | Exam lists |
| results | `examination, student` | **unique compound** | One result per student per exam |
| results | `student, isPublished` | compound | Student result queries |
| announcements | `isArchived, publishAt` / `audience, course, department` | compound | Feeds |
| announcements | `notifyStatus, publishAt` | compound | Finds announcements whose notifications are still to be sent |
| notifications | `user, isRead, createdAt` | compound | Inbox and unread count |
| notifications | `user, announcement` | **unique compound (partial)** | One notification per user per announcement; other notifications are not limited |
| auditLogs | `createdAt`, `entity, entityId` | | Audit browsing |

## Validation

Validation happens at three layers:

1. **Request validation** (Zod, `backend/src/validators`) – types, formats, lengths, enums, unknown fields rejected with `.strict()`.
2. **Business rules** (services) – e.g. marks ≤ total, no future attendance, enrollment eligibility, teacher assignment checks, dependent-record checks before deletes.
3. **Schema validation** (Mongoose) – required fields, enums, min/max, cross-field checks (`endDate > startDate`, `passingMarks ≤ totalMarks`, announcement targets), and unique indexes as the final guard against races.

## Transactions

Multi-document writes that must succeed or fail together use `withTransaction` (`backend/src/utils/transaction.js`):

- Create student / teacher (user + profile + audit + welcome notification)
- Update student / teacher (profile + user name/email)
- Archive / restore / activate / deactivate accounts (profile + user + session revocation + enrollment withdrawal)
- Create / update semester when changing the current semester
- Bulk enrollment (inserts, re-activations, audit, notifications)
- Mark attendance (records + absence notifications)
- Enter marks (bulk upsert + exam status)
- **Publish results** (exam + all results + student notifications + audit)
- Result corrections (marks + grade + correction log + notification)

### Deployment requirement

MongoDB transactions require a **replica set or sharded cluster**. Every MongoDB Atlas cluster (including the free M0 tier) is a replica set, so no extra configuration is needed. For local development without Atlas, run `npm run db:local` (single-node replica set on port 27018) or start `mongod --replSet rs0` and run `rs.initiate()`. Automated tests use `MongoMemoryReplSet` for the same reason.

## Seed data

- `npm run seed` – first-time demo seed. Wipes the database and creates the data of a fictional engineering college: 4 departments (CSBS, CSE, IT, ECE), 8 teachers, 40 students, 24 B.Tech courses, 3 semesters (Odd / Even), assignments, 120 enrollments, 2,880 attendance records, examinations (published and unpublished), results, announcements and notifications. All emails use the reserved `smartcampus.example` domain. Teachers and students use `SEED_DEMO_PASSWORD`; the admin uses a different `SEED_ADMIN_PASSWORD`. The built-in defaults only work on a localhost database. It refuses `NODE_ENV=production` and any database that already has users but no demo marker (unless `--force`), and writes a marker to the `demo_marker` collection.
- `npm run demo:reset` – resets a public demo to fresh data. Runs only on a database with the demo marker (no override), with the same password rules. Rules: `backend/src/seeds/demoGuards.js`.
- `npm run seed:admin` – **production-safe** initial admin provisioning from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Validates password strength, is idempotent, never overwrites an existing account.
