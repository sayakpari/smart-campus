import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LogIn, GraduationCap } from 'lucide-react';
import AuthLayout from '@/layouts/AuthLayout.jsx';
import FormInput from '@/components/FormInput.jsx';
import { loginSchema } from '@/validators/schemas.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { parseError } from '@/services/api.js';
import { ROLE_HOME } from '@/utils/navigation.js';

// Public demo password for the demo teacher and student only (never the admin's). Set VITE_DEMO_PASSWORD
// for a public demo; in local development the seed's local default is shown.
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || (import.meta.env.DEV ? 'Password@123' : '');

export default function Login() {
  const { login, user, initializing } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (!initializing && user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const u = await login(values);
      const from = location.state?.from;
      const home = ROLE_HOME[u.role];
      navigate(from && from.startsWith(home) ? from : home, { replace: true });
    } catch (err) {
      setServerError(parseError(err).message);
    }
  };

  return (
    <AuthLayout>
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2 lg:hidden">
          <div className="rounded-lg bg-primary-700 p-1.5"><GraduationCap className="h-5 w-5 text-white" aria-hidden /></div>
          <span className="font-semibold text-slate-900">Smart Campus</span>
        </div>
        <h2 className="text-2xl font-semibold text-slate-900">Sign in</h2>
        <p className="mt-1 text-sm text-slate-500">Use the account provided by your university administrator.</p>

        <form className="mt-8 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</div>}
          <FormInput label="Email address" type="email" autoComplete="email" placeholder="you@university.edu" error={errors.email?.message} {...register('email')} />
          <div className="relative">
            <FormInput label="Password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" error={errors.password?.message} {...register('password')} />
            <button type="button" className="absolute right-2 top-7 rounded p-1.5 text-slate-400 hover:text-slate-600" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
            <LogIn className="h-4 w-4" /> {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        {DEMO_PASSWORD && (
          <div className="mt-8 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
            <p className="font-medium text-slate-600">Demo accounts (password: {DEMO_PASSWORD})</p>
            <p>Teacher: priya.raman@smartcampus.example</p>
            <p>Student: student@smartcampus.example</p>
          </div>
        )}

        <p className="mt-6 text-xs text-slate-500">
          Student project with fictional demo data. Don&apos;t enter your real college password.{' '}
          <Link to="/about" className="font-medium text-primary-700 underline hover:text-primary-900">About this project</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
