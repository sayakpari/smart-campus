import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import Login from '@/pages/auth/Login.jsx';
import { renderWithProviders, users } from './utils.jsx';

const setup = (login) => renderWithProviders(
  <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/admin" element={<p>Admin home</p>} />
    <Route path="/student" element={<p>Student home</p>} />
  </Routes>,
  { route: '/login', auth: { login } },
);

describe('Login form', () => {
  it('shows validation errors for empty and invalid input', async () => {
    const login = vi.fn();
    setup(login);
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/email address/i), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('submits credentials and redirects to the role dashboard', async () => {
    const login = vi.fn().mockResolvedValue(users.student);
    setup(login);
    await userEvent.type(screen.getByLabelText(/email address/i), 'sam@x.edu');
    await userEvent.type(screen.getByLabelText(/^password/i), 'Secret@123');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(login).toHaveBeenCalledWith({ email: 'sam@x.edu', password: 'Secret@123' }));
    expect(await screen.findByText('Student home')).toBeInTheDocument();
  });

  it('displays the server error on failed login', async () => {
    const login = vi.fn().mockRejectedValue({ response: { status: 401, data: { message: 'Invalid email or password' } } });
    setup(login);
    await userEvent.type(screen.getByLabelText(/email address/i), 'sam@x.edu');
    await userEvent.type(screen.getByLabelText(/^password/i), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('toggles password visibility', async () => {
    setup(vi.fn());
    const input = screen.getByLabelText(/^password/i);
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(input).toHaveAttribute('type', 'text');
  });
});
