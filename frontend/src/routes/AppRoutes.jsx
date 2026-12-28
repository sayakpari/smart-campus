import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import ProtectedRoute, { RoleRedirect } from './ProtectedRoute.jsx';
import DashboardLayout from '@/layouts/DashboardLayout.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
// Public page: loaded up front so it shows at once, even while the backend is waking up.
import About from '@/pages/About.jsx';
import Login from '@/pages/auth/Login.jsx';
import Unauthorized from '@/pages/auth/Unauthorized.jsx';
import NotFound from '@/pages/auth/NotFound.jsx';

// Route-level code splitting keeps the initial bundle small.
const AdminDashboard = lazy(() => import('@/pages/admin/Dashboard.jsx'));
const Students = lazy(() => import('@/pages/admin/Students.jsx'));
const StudentForm = lazy(() => import('@/pages/admin/StudentForm.jsx'));
const StudentDetails = lazy(() => import('@/pages/admin/StudentDetails.jsx'));
const Teachers = lazy(() => import('@/pages/admin/Teachers.jsx'));
const TeacherForm = lazy(() => import('@/pages/admin/TeacherForm.jsx'));
const TeacherDetails = lazy(() => import('@/pages/admin/TeacherDetails.jsx'));
const Departments = lazy(() => import('@/pages/admin/Departments.jsx'));
const Courses = lazy(() => import('@/pages/admin/Courses.jsx'));
const Semesters = lazy(() => import('@/pages/admin/Semesters.jsx'));
const Assignments = lazy(() => import('@/pages/admin/Assignments.jsx'));
const Enrollments = lazy(() => import('@/pages/admin/Enrollments.jsx'));
const AttendanceReports = lazy(() => import('@/pages/admin/AttendanceReports.jsx'));
const Results = lazy(() => import('@/pages/admin/Results.jsx'));
const Analytics = lazy(() => import('@/pages/admin/Analytics.jsx'));
const Settings = lazy(() => import('@/pages/admin/Settings.jsx'));

const TeacherDashboard = lazy(() => import('@/pages/teacher/Dashboard.jsx'));
const TeacherCourses = lazy(() => import('@/pages/teacher/MyCourses.jsx'));
const TeacherStudents = lazy(() => import('@/pages/teacher/MyStudents.jsx'));
const MarkAttendance = lazy(() => import('@/pages/teacher/MarkAttendance.jsx'));
const AttendanceHistory = lazy(() => import('@/pages/teacher/AttendanceHistory.jsx'));
const EnterMarks = lazy(() => import('@/pages/teacher/EnterMarks.jsx'));

const StudentDashboard = lazy(() => import('@/pages/student/Dashboard.jsx'));
const StudentCourses = lazy(() => import('@/pages/student/MyCourses.jsx'));
const MyAttendance = lazy(() => import('@/pages/student/MyAttendance.jsx'));
const StudentExaminations = lazy(() => import('@/pages/student/Examinations.jsx'));
const MyResults = lazy(() => import('@/pages/student/MyResults.jsx'));

const Examinations = lazy(() => import('@/pages/shared/Examinations.jsx'));
const AnnouncementsManage = lazy(() => import('@/pages/shared/AnnouncementsManage.jsx'));
const AnnouncementsFeed = lazy(() => import('@/pages/shared/AnnouncementsFeed.jsx'));
const Notifications = lazy(() => import('@/pages/shared/Notifications.jsx'));
const Profile = lazy(() => import('@/pages/shared/Profile.jsx'));

const page = (el) => <Suspense fallback={<div className="py-16"><LoadingSpinner /></div>}>{el}</Suspense>;

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/about" element={<About />} />
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="/" element={<RoleRedirect />} />
      {/* Role-neutral deep links used by notifications. */}
      <Route path="/announcements" element={<RoleRedirect suffix="/announcements" />} />
      <Route path="/notifications" element={<RoleRedirect suffix="/notifications" />} />

      <Route path="/admin" element={<ProtectedRoute roles={['ADMIN']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={page(<AdminDashboard />)} />
        <Route path="analytics" element={page(<Analytics />)} />
        <Route path="students" element={page(<Students />)} />
        <Route path="students/new" element={page(<StudentForm />)} />
        <Route path="students/:id" element={page(<StudentDetails />)} />
        <Route path="students/:id/edit" element={page(<StudentForm />)} />
        <Route path="teachers" element={page(<Teachers />)} />
        <Route path="teachers/new" element={page(<TeacherForm />)} />
        <Route path="teachers/:id" element={page(<TeacherDetails />)} />
        <Route path="teachers/:id/edit" element={page(<TeacherForm />)} />
        <Route path="departments" element={page(<Departments />)} />
        <Route path="courses" element={page(<Courses />)} />
        <Route path="semesters" element={page(<Semesters />)} />
        <Route path="assignments" element={page(<Assignments />)} />
        <Route path="enrollments" element={page(<Enrollments />)} />
        <Route path="attendance" element={page(<AttendanceReports />)} />
        <Route path="examinations" element={page(<Examinations />)} />
        <Route path="results" element={page(<Results />)} />
        <Route path="announcements" element={page(<AnnouncementsManage />)} />
        <Route path="notifications" element={page(<Notifications />)} />
        <Route path="settings" element={page(<Settings />)} />
      </Route>

      <Route path="/teacher" element={<ProtectedRoute roles={['TEACHER']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={page(<TeacherDashboard />)} />
        <Route path="courses" element={page(<TeacherCourses />)} />
        <Route path="students" element={page(<TeacherStudents />)} />
        <Route path="attendance" element={page(<MarkAttendance />)} />
        <Route path="attendance/history" element={page(<AttendanceHistory />)} />
        <Route path="examinations" element={page(<Examinations />)} />
        <Route path="marks" element={page(<EnterMarks />)} />
        <Route path="announcements" element={page(<AnnouncementsManage />)} />
        <Route path="notifications" element={page(<Notifications />)} />
        <Route path="profile" element={page(<Profile />)} />
      </Route>

      <Route path="/student" element={<ProtectedRoute roles={['STUDENT']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={page(<StudentDashboard />)} />
        <Route path="profile" element={page(<Profile />)} />
        <Route path="courses" element={page(<StudentCourses />)} />
        <Route path="attendance" element={page(<MyAttendance />)} />
        <Route path="examinations" element={page(<StudentExaminations />)} />
        <Route path="results" element={page(<MyResults />)} />
        <Route path="announcements" element={page(<AnnouncementsFeed />)} />
        <Route path="notifications" element={page(<Notifications />)} />
      </Route>

      <Route path="/404" element={<NotFound />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
