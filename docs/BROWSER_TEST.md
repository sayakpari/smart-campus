# Browser test – Smart Campus

Last run: 2026-12-24, local machine, Google Chrome (headless, driven by Playwright), throwaway in-memory
MongoDB seeded with `npm run seed` and reset with `npm run demo:reset`.
Sizes: desktop 1366×850 and mobile 390×844 (touch).

## Automated results

| Check | Result |
|---|---|
| Every menu page, 3 roles × 2 sizes (66 page visits) | No crashes, no "Could not load data", no failed API calls, mobile menu closes after each tap |
| Page width on phones (11 list pages) | All 390 px after the fix below (no sideways scrolling) |
| Main tasks (28 steps, list below) | 28 / 28 passed |

Only expected console message: a 401 from `/auth/refresh` when the login page checks for an existing session.

## Bugs found and fixed

1. **Teachers could enter marks for an exam that has not happened yet** (for example a final dated next month).
   Fixed in `backend/src/services/exam.service.js` (API rejects it) and `frontend/src/pages/teacher/EnterMarks.jsx`
   (form is locked with a message). Test: `backend/tests/exams.test.js` "rejects marks before the examination date".
2. **Pages with tables were wider than a phone screen** (513–723 px on a 390 px screen), so the page could be dragged
   sideways. Cause: a screen-reader-only "Actions" header (`position: absolute`) escaped the table's scroll box.
   Fixed with `relative` on the scroll box in `frontend/src/components/DataTable.jsx` and `EnterMarks.jsx`.

Note: running the browser scripts many times in a row from one computer hit the general API limit
(1000 requests / 15 min per IP). That is the limiter working; see the README limitations.

## Click-by-click checklist (repeat by hand)

Start: `npm run db:local`, `npm run seed`, `npm run dev` (backend) and `npm run dev` (frontend). Logins are in the README.
Do it once on a computer and once on a phone (or Chrome DevTools device mode, 390 px wide).

**Admin** (`admin@smartcampus.example`)
1. Log in → Dashboard shows 40 students, charts load.
2. Departments → New department → Code `TST`, Name `Test Department` → Save → it appears in the list.
3. Students → Add student → fill every field, Department = Computer Science & Engineering, Semester 3 → Create student.
4. Enrollments → Enroll students → pick a semester and `CS301` → type the new student's name → tick → Enroll.
5. Examinations → filter "Unpublished", search `Internal Exam 2` → Publish results (send icon) → confirm.
6. Reports & Analytics → press a CSV button → a `.csv` file downloads and opens with a header row.
7. Announcements → New announcement → Title + Message → Save → it is in the list.
8. Press F5 → still logged in. User menu → Log out → open `/admin/students` → you are sent to the login page.

**Teacher** (`priya.raman@smartcampus.example`)
1. Mark Attendance → Course `CS301`, Date today → All absent, then All present → Submit attendance.
2. Enter Marks → choose `Internal Exam 2` → type a mark → Save marks.
3. Enter Marks → choose `End Semester Examination` (future date) → form is locked: "has not taken place yet".
4. Announcements → New announcement → Course = CS301 → Save.
5. Attendance History → Courses = CS301 → pencil "Correct attendance" → new status + reason → Save.
6. Attendance History → CSV → a file with one row per student downloads.

**Student** (`student@smartcampus.example`)
1. Dashboard shows an attendance % and recent results.
2. My Courses lists CS course codes; My Attendance shows percentages.
3. My Results shows Internal Exam 1 and Assignment 1 (published), not Internal Exam 2 (unpublished).
4. Announcements shows the admin's announcement from step 7 above.
5. Notifications → Mark all read.
6. Type `/admin/students` in the address bar → you land on "Unauthorized".

On the phone, also check: the ☰ menu opens and closes after each tap, and no page can be dragged sideways.
