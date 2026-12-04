import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '@/context/AuthContext.jsx';
import { ROLE_HOME } from '@/utils/navigation.js';

export default function NotFound() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 rounded-full bg-primary-50 p-4"><Compass className="h-8 w-8 text-primary-600" aria-hidden /></div>
      <p className="text-sm font-semibold text-primary-600">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">The page you are looking for does not exist or has been moved.</p>
      <Link to={user ? ROLE_HOME[user.role] : '/login'} className="btn-primary mt-6">Go home</Link>
    </div>
  );
}
