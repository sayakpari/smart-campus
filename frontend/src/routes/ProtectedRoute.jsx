import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { ROLE_HOME } from '@/utils/navigation.js';

/** Requires an authenticated user; optionally restricts to specific roles. */
export default function ProtectedRoute({ roles, children }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <LoadingSpinner fullScreen label="Loading your workspace..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return children || <Outlet />;
}

/** Sends authenticated users to their own dashboard. */
export function RoleRedirect({ suffix = '' }) {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingSpinner fullScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`${ROLE_HOME[user.role]}${suffix}`} replace />;
}
