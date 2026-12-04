import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '@/context/AuthContext.jsx';
import { ToastProvider } from '@/context/ToastContext.jsx';

export function renderWithProviders(ui, { user = null, initializing = false, route = '/', auth = {} } = {}) {
  const value = {
    user, initializing, isAuthenticated: Boolean(user),
    login: auth.login || (async () => user), logout: auth.logout || (async () => {}), refreshUser: async () => user,
  };
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthContext.Provider value={value}>{ui}</AuthContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

export const users = {
  admin: { id: 'a1', name: 'Ada Admin', email: 'admin@x.edu', role: 'ADMIN' },
  teacher: { id: 't1', name: 'Tom Teacher', email: 't@x.edu', role: 'TEACHER' },
  student: { id: 's1', name: 'Sam Student', email: 's@x.edu', role: 'STUDENT' },
};
