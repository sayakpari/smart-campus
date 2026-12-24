# PROGRESS – feature/complete-project

Work to finish Smart Campus after the 2026-12-24 audit. Updated after every phase.
Older phase history: [docs/PROJECT_PROGRESS.md](docs/PROJECT_PROGRESS.md).

## Done

- **Phase 1: semester data leak fixed.** Teachers are now limited by course AND semester.
  - New helpers `teacherPairs`, `studentPairs`, `pairsFilter`, `teacherScope`, `withScope` in `backend/src/services/access.service.js`.
  - Used in: attendance list, course summary, student summary, student-view check, attendance sheet (`attendance.service.js`);
    exam list for teachers and students, result list and its CSV (`exam.service.js`); exam report, teacher and student dashboards
    (`report.service.js`, `report.controller.js`); course announcements need the teacher to teach the course this semester (`announcement.service.js`).
  - Also fixed: the exam report's `department` filter used to replace the teacher's limit.
  - Test: `backend/tests/semesterScope.test.js` (13 tests; 11 of them fail on the old code).

## Pending

- Phase 2: per-account failed-login limit; tests for it and for the general API rate limit.
- Phase 3: safe demo seed (separate passwords from env, refuse non-local DB with defaults, demo reset command).
- Phase 4: browser test of admin / teacher / student on desktop and mobile.
- Phase 5: launch preparation (deploy config, SPA refresh, "server waking up" message, GitHub Actions, LICENSE, README).

## Next

Phase 2.

## Known limitations

- Course announcements have no semester field. Feeds show course announcements to everyone ever enrolled in / assigned to the course.
