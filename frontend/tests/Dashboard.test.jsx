import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { GraduationCap } from 'lucide-react';
import DashboardCard from '@/components/DashboardCard.jsx';
import { renderWithProviders, users } from './utils.jsx';

vi.mock('@/services/resources.js', () => ({
  reportService: {
    dashboard: vi.fn().mockResolvedValue({
      data: {
        currentSemester: { name: 'Fall', academicYear: '2026-2027' },
        totals: { students: 42, teachers: 7, departments: 4, courses: 11, enrollments: 120 },
        attendance: { present: 80, late: 10, absent: 10, total: 100, percentage: 90 },
        recentStudents: [{ _id: 's1', fullName: 'Alice Doe', studentId: 'CS001', semester: 3, department: { code: 'CSE' }, createdAt: '2026-11-01' }],
        recentAnnouncements: [{ _id: 'a1', title: 'Exams soon', audience: 'all', priority: 'urgent', publishAt: '2026-11-02', createdBy: { name: 'Admin' } }],
        departments: [{ _id: 'd1', code: 'CSE', students: 20, teachers: 3, courses: 5 }],
        courseEnrollments: [{ courseId: 'c1', code: 'CS101', title: 'Programming', enrolled: 30 }],
        gradeDistribution: [],
        examPerformance: [],
      },
    }),
  },
}));

const { default: AdminDashboard } = await import('@/pages/admin/Dashboard.jsx');

describe('Dashboard components', () => {
  it('DashboardCard renders title, value and hint', () => {
    renderWithProviders(<DashboardCard title="Students" value={42} hint="Active" icon={GraduationCap} />);
    expect(screen.getByText('Students')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('Admin dashboard renders statistics returned by the API', async () => {
    renderWithProviders(<AdminDashboard />, { user: users.admin });
    expect(await screen.findByText('Admin Dashboard')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.getByText('Alice Doe')).toBeInTheDocument();
    expect(screen.getByText('Exams soon')).toBeInTheDocument();
    expect(screen.getByText(/Fall 2026-2027/)).toBeInTheDocument();
  });
});
