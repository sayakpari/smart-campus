import {
  LayoutDashboard, Users, GraduationCap, Building2, BookOpen, CalendarDays, ClipboardCheck, FileText, Award, Megaphone, Bell,
  Settings, ChartColumn, Link2, UserCheck, User, ClipboardList, History,
} from 'lucide-react';

export const ROLE_HOME = { ADMIN: '/admin', TEACHER: '/teacher', STUDENT: '/student' };

export const NAVIGATION = {
  ADMIN: [
    { section: 'Overview', items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/analytics', label: 'Reports & Analytics', icon: ChartColumn },
    ] },
    { section: 'People', items: [
      { to: '/admin/students', label: 'Students', icon: GraduationCap },
      { to: '/admin/teachers', label: 'Teachers', icon: Users },
    ] },
    { section: 'Academics', items: [
      { to: '/admin/departments', label: 'Departments', icon: Building2 },
      { to: '/admin/courses', label: 'Courses', icon: BookOpen },
      { to: '/admin/semesters', label: 'Semesters', icon: CalendarDays },
      { to: '/admin/assignments', label: 'Course Assignments', icon: Link2 },
      { to: '/admin/enrollments', label: 'Enrollments', icon: UserCheck },
    ] },
    { section: 'Assessment', items: [
      { to: '/admin/attendance', label: 'Attendance Reports', icon: ClipboardCheck },
      { to: '/admin/examinations', label: 'Examinations', icon: FileText },
      { to: '/admin/results', label: 'Results', icon: Award },
    ] },
    { section: 'Communication', items: [
      { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
    ] },
  ],
  TEACHER: [
    { section: 'Overview', items: [{ to: '/teacher', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
    { section: 'Teaching', items: [
      { to: '/teacher/courses', label: 'My Courses', icon: BookOpen },
      { to: '/teacher/students', label: 'My Students', icon: GraduationCap },
      { to: '/teacher/attendance', label: 'Mark Attendance', icon: ClipboardCheck },
      { to: '/teacher/attendance/history', label: 'Attendance History', icon: History },
    ] },
    { section: 'Assessment', items: [
      { to: '/teacher/examinations', label: 'Examinations', icon: FileText },
      { to: '/teacher/marks', label: 'Enter Marks', icon: ClipboardList },
    ] },
    { section: 'Communication', items: [
      { to: '/teacher/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/teacher/notifications', label: 'Notifications', icon: Bell },
      { to: '/teacher/profile', label: 'Profile', icon: User },
    ] },
  ],
  STUDENT: [
    { section: 'Overview', items: [
      { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/student/profile', label: 'Profile', icon: User },
    ] },
    { section: 'Academics', items: [
      { to: '/student/courses', label: 'My Courses', icon: BookOpen },
      { to: '/student/attendance', label: 'My Attendance', icon: ClipboardCheck },
      { to: '/student/examinations', label: 'Examinations', icon: FileText },
      { to: '/student/results', label: 'My Results', icon: Award },
    ] },
    { section: 'Communication', items: [
      { to: '/student/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/student/notifications', label: 'Notifications', icon: Bell },
    ] },
  ],
};
