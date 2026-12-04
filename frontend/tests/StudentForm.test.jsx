import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import { renderWithProviders, users } from './utils.jsx';

vi.mock('@/services/resources.js', () => ({
  departmentService: { list: vi.fn().mockResolvedValue({ data: [{ _id: 'd1', code: 'CSE', name: 'Computer Science' }], meta: {} }) },
  studentService: { create: vi.fn(), get: vi.fn(), update: vi.fn() },
  semesterService: { list: vi.fn() },
  courseService: { list: vi.fn() },
}));

const { studentService } = await import('@/services/resources.js');
const { default: StudentForm } = await import('@/pages/admin/StudentForm.jsx');

const setup = () => renderWithProviders(
  <Routes>
    <Route path="/admin/students/new" element={<StudentForm />} />
    <Route path="/admin/students/:id" element={<p>Student details page</p>} />
  </Routes>,
  { route: '/admin/students/new', user: users.admin },
);

describe('Student form', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates required fields and password strength', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /create student/i }));
    expect(await screen.findByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('Department is required')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(studentService.create).not.toHaveBeenCalled();
  });

  it('submits a valid student and navigates to the details page', async () => {
    studentService.create.mockResolvedValue({ message: 'Student created successfully', data: { _id: 'new1' } });
    setup();
    await screen.findByRole('option', { name: 'CSE - Computer Science' });
    await userEvent.type(screen.getByLabelText(/full name/i), 'Jane Doe');
    await userEvent.type(screen.getByLabelText(/date of birth/i), '2004-02-10');
    await userEvent.type(screen.getByLabelText(/student id/i), 'CS23001');
    await userEvent.selectOptions(screen.getByLabelText(/department/i), 'd1');
    await userEvent.clear(screen.getByLabelText(/^semester/i));
    await userEvent.type(screen.getByLabelText(/^semester/i), '3');
    await userEvent.type(screen.getByLabelText(/admission date/i), '2025-08-01');
    await userEvent.type(screen.getByLabelText(/^email/i), 'jane@x.edu');
    await userEvent.type(screen.getByLabelText(/initial password/i), 'Strong@123');
    await userEvent.click(screen.getByRole('button', { name: /create student/i }));

    await waitFor(() => expect(studentService.create).toHaveBeenCalledTimes(1));
    const payload = studentService.create.mock.calls[0][0];
    expect(payload).toMatchObject({ fullName: 'Jane Doe', studentId: 'CS23001', department: 'd1', semester: 3, email: 'jane@x.edu' });
    expect(payload.dateOfBirth).toMatch(/^2004-02-10T/);
    expect(payload.gender).toBeUndefined();
    expect(await screen.findByText('Student details page')).toBeInTheDocument();
  });

  it('maps server validation errors onto fields', async () => {
    studentService.create.mockRejectedValue({ response: { status: 409, data: { message: 'Email is already in use', errors: [{ field: 'body.email', message: 'Email is already in use' }] } } });
    setup();
    await screen.findByRole('option', { name: 'CSE - Computer Science' });
    await userEvent.type(screen.getByLabelText(/full name/i), 'Jane Doe');
    await userEvent.type(screen.getByLabelText(/date of birth/i), '2004-02-10');
    await userEvent.type(screen.getByLabelText(/student id/i), 'CS23001');
    await userEvent.selectOptions(screen.getByLabelText(/department/i), 'd1');
    await userEvent.type(screen.getByLabelText(/admission date/i), '2025-08-01');
    await userEvent.type(screen.getByLabelText(/^email/i), 'taken@x.edu');
    await userEvent.type(screen.getByLabelText(/initial password/i), 'Strong@123');
    await userEvent.click(screen.getByRole('button', { name: /create student/i }));
    expect(await screen.findAllByText('Email is already in use')).not.toHaveLength(0);
  });
});
