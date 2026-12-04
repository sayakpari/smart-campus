import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Card from '@/components/Card.jsx';
import FormInput from '@/components/FormInput.jsx';
import { changePasswordSchema, applyServerErrors } from '@/validators/schemas.js';
import { authService } from '@/services/resources.js';
import { useAction } from '@/hooks/useAction.js';
import { useAuth } from '@/context/AuthContext.jsx';

export default function ChangePasswordCard() {
  const { run } = useAction();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const onSubmit = async ({ currentPassword, newPassword }) => {
    const res = await run(() => authService.changePassword({ currentPassword, newPassword }), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) { await logout(); navigate('/login', { replace: true }); }
  };
  return (
    <Card title="Change password" description="You will be signed out of all devices.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormInput label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <FormInput label="New password" type="password" autoComplete="new-password" hint="Min 8 chars with upper, lower case and a number." error={errors.newPassword?.message} {...register('newPassword')} />
        <FormInput label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <button type="submit" className="btn-primary" disabled={isSubmitting}><KeyRound className="h-4 w-4" /> Update password</button>
      </form>
    </Card>
  );
}
