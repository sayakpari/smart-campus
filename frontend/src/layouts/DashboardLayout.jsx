import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '@/components/Sidebar.jsx';
import Navbar from '@/components/Navbar.jsx';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { useAuth } from '@/context/AuthContext.jsx';

export default function DashboardLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  return (
    <div className="min-h-screen">
      <Sidebar role={user.role} open={open} onClose={() => setOpen(false)} />
      <div className="lg:pl-64">
        <Navbar onMenuClick={() => setOpen(true)} />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Reset the boundary when navigating so one broken page does not block the app. */}
          <ErrorBoundary key={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
