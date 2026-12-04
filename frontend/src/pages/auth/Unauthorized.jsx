import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext.jsx';
import { ROLE_HOME } from '@/utils/navigation.js';

export default function Unauthorized() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 rounded-full bg-amber-50 p-4"><ShieldAlert className="h-8 w-8 text-amber-600" aria-hidden /></div>
      <p className="text-sm font-semibold text-amber-600">403</p>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">Access denied</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">You do not have permission to view this page.</p>
      <Link to={user ? ROLE_HOME[user.role] : '/login'} className="btn-primary mt-6">{user ? 'Go to my dashboard' : 'Go to sign in'}</Link>
    </div>
  );
}
