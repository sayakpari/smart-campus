import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from '@/routes/ProtectedRoute.jsx';
import { renderWithProviders, users } from './utils.jsx';

const tree = (
  <Routes>
    <Route path="/login" element={<p>Login page</p>} />
    <Route path="/unauthorized" element={<p>Unauthorized page</p>} />
    <Route path="/admin" element={<ProtectedRoute roles={['ADMIN']}><p>Admin area</p></ProtectedRoute>} />
  </Routes>
);

describe('ProtectedRoute', () => {
  it('redirects anonymous users to login', () => {
    renderWithProviders(tree, { route: '/admin' });
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('shows a loader while the session is being restored', () => {
    renderWithProviders(tree, { route: '/admin', initializing: true });
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('renders the page for an authorised role', () => {
    renderWithProviders(tree, { route: '/admin', user: users.admin });
    expect(screen.getByText('Admin area')).toBeInTheDocument();
  });

  it.each(['teacher', 'student'])('sends a %s to the unauthorized page', (role) => {
    renderWithProviders(tree, { route: '/admin', user: users[role] });
    expect(screen.getByText('Unauthorized page')).toBeInTheDocument();
  });
});
