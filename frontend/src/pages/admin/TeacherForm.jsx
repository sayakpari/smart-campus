import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Save } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import FormInput from '@/components/FormInput.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import { teacherCreateSchema, teacherEditSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';
import { teacherService } from '@/services/resources.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useDepartmentOptions, toOptions } from '@/hooks/useOptions.js';
import { toInputDate } from '@/utils/format.js';

const EMPTY = { fullName: '', email: '', password: '', employeeId: '', phone: '', department: '', designation: 'Lecturer', qualification: '', joiningDate: '' };

export default function TeacherForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { run } = useAction();
  const { data: departments } = useDepartmentOptions();
  const existing = useFetch(() => teacherService.get(id), [id], { enabled: isEdit });
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(isEdit ? teacherEditSchema : teacherCreateSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    const t = existing.data;
    if (!t) return;
    reset({
      fullName: t.fullName, email: t.user?.email || '', employeeId: t.employeeId, phone: t.phone || '', department: t.department?._id || '',
      designation: t.designation || '', qualification: t.qualification || '', joiningDate: toInputDate(t.joiningDate),
    });
  }, [existing.data, reset]);

  const onSubmit = async (values) => {
    const payload = toPayload(values, { dates: ['joiningDate'] });
    const res = await run(() => (isEdit ? teacherService.update(id, payload) : teacherService.create(payload)), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) navigate(`/admin/teachers/${res.data._id}`);
  };

  if (isEdit && existing.error) return <ErrorState message={existing.error.message} onRetry={existing.reload} />;
  if (isEdit && existing.loading) return <LoadingSpinner />;

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit teacher' : 'Add teacher'}
        description={isEdit ? existing.data?.fullName : 'Creates the faculty profile and login account.'}
        actions={<Link to={isEdit ? `/admin/teachers/${id}` : '/admin/teachers'} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</Link>}
      />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <Card title="Profile">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormInput label="Full name" required error={errors.fullName?.message} {...register('fullName')} />
            <FormInput label="Employee ID" required placeholder="EMP010" error={errors.employeeId?.message} {...register('employeeId')} />
            <SelectInput label="Department" required options={toOptions(departments, (d) => `${d.code} - ${d.name}`)} error={errors.department?.message} {...register('department')} />
            <FormInput label="Designation" error={errors.designation?.message} {...register('designation')} />
            <FormInput label="Qualification" error={errors.qualification?.message} {...register('qualification')} />
            <FormInput label="Joining date" type="date" required error={errors.joiningDate?.message} {...register('joiningDate')} />
            <FormInput label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
          </div>
        </Card>
        <Card title="Login account">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormInput label="Email" type="email" required autoComplete="off" error={errors.email?.message} {...register('email')} />
            {!isEdit && <FormInput label="Initial password" type="password" required autoComplete="new-password" hint="Min 8 chars with upper, lower case and a number." error={errors.password?.message} {...register('password')} />}
          </div>
        </Card>
        <div className="flex justify-end gap-2">
          <Link to="/admin/teachers" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}><Save className="h-4 w-4" /> {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create teacher'}</button>
        </div>
      </form>
    </>
  );
}
