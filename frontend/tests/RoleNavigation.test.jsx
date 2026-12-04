import { describe, it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import Sidebar from '@/components/Sidebar.jsx';
import { renderWithProviders, users } from './utils.jsx';

const labels = () => within(screen.getByRole('navigation', { name: /main navigation/i })).getAllByRole('link').map((l) => l.textContent);

describe('Role-based navigation', () => {
  it('admin sees administrative modules', () => {
    renderWithProviders(<Sidebar role="ADMIN" open onClose={() => {}} />, { user: users.admin });
    expect(labels()).toEqual(expect.arrayContaining(['Students', 'Teachers', 'Departments', 'Enrollments', 'Results', 'Settings']));
    expect(labels()).not.toContain('Mark Attendance');
  });

  it('teacher sees teaching tools but no admin modules', () => {
    renderWithProviders(<Sidebar role="TEACHER" open onClose={() => {}} />, { user: users.teacher });
    expect(labels()).toEqual(expect.arrayContaining(['My Courses', 'Mark Attendance', 'Enter Marks']));
    expect(labels()).not.toContain('Departments');
    expect(labels()).not.toContain('Settings');
  });

  it('student sees only personal academic pages', () => {
    renderWithProviders(<Sidebar role="STUDENT" open onClose={() => {}} />, { user: users.student });
    expect(labels()).toEqual(expect.arrayContaining(['My Attendance', 'My Results', 'Profile']));
    expect(labels()).not.toContain('Students');
    expect(labels()).not.toContain('Enter Marks');
  });
});
