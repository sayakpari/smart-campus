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
import { studentCreateSchema, studentEditSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';
import { studentService } from '@/services/resources.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useDepartmentOptions, toOptions } from '@/hooks/useOptions.js';
import { toInputDate } from '@/utils/format.js';

const GENDERS = [
  { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }, { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const EMPTY = { fullName: '', email: '', password: '', studentId: '', phone: '', dateOfBirth: '', gender: '', address: '', department: '', semester: 1, admissionDate: '' };

export default function StudentForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { run } = useAction();
  const { data: departments } = useDepartmentOptions();
  const existing = useFetch(() => studentService.get(id), [id], { enabled: isEdit });

  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(isEdit ? studentEditSchema : studentCreateSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    const s = existing.data;
    if (!s) return;
    reset({
      fullName: s.fullName, email: s.user?.email || '', studentId: s.studentId, phone: s.phone || '', dateOfBirth: toInputDate(s.dateOfBirth),
      gender: s.gender || '', address: s.address || '', department: s.department?._id || '', semester: s.semester, admissionDate: toInputDate(s.admissionDate),
    });
  }, [existing.data, reset]);

  const onSubmit = async (values) => {
    const payload = toPayload(values, { dates: ['dateOfBirth', 'admissionDate'], nullable: isEdit ? ['gender'] : [] });
    const res = await run(() => (isEdit ? studentService.update(id, payload) : studentService.create(payload)), {
      onError: (e) => applyServerErrors(setError, e.errors),
    });
    if (res) navigate(`/admin/students/${res.data._id}`);
  };

  if (isEdit && existing.error) return <ErrorState message={existing.error.message} onRetry={existing.reload} />;
  if (isEdit && existing.loading) return <LoadingSpinner />;

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit student' : 'Add student'}
        description={isEdit ? existing.data?.fullName : 'Creates the student profile and login account.'}
        actions={<Link to={isEdit ? `/admin/students/${id}` : '/admin/students'} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</Link>}
      />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <Card title="Personal information">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormInput label="Full name" required error={errors.fullName?.message} {...register('fullName')} />
            <FormInput label="Date of birth" type="date" required error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
            <SelectInput label="Gender (optional)" options={GENDERS} placeholder="Not specified" error={errors.gender?.message} {...register('gender')} />
            <FormInput label="Phone" type="tel" placeholder="+1 555 0100" error={errors.phone?.message} {...register('phone')} />
            <FormInput label="Address" className="md:col-span-2" error={errors.address?.message} {...register('address')} />
          </div>
        </Card>
        <Card title="Academic details">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormInput label="Student ID" required placeholder="CS23001" error={errors.studentId?.message} {...register('studentId')} />
            <SelectInput label="Department" required options={toOptions(departments, (d) => `${d.code} - ${d.name}`)} error={errors.department?.message} {...register('department')} />
            <FormInput label="Semester" type="number" min={1} max={12} required error={errors.semester?.message} {...register('semester')} />
            <FormInput label="Admission date" type="date" required error={errors.admissionDate?.message} {...register('admissionDate')} />
          </div>
        </Card>
        <Card title="Login account">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormInput label="Email" type="email" required autoComplete="off" error={errors.email?.message} {...register('email')} />
            {!isEdit && (
              <FormInput label="Initial password" type="password" required autoComplete="new-password" hint="Min 8 chars with upper, lower case and a number." error={errors.password?.message} {...register('password')} />
            )}
          </div>
        </Card>
        <div className="flex justify-end gap-2">
          <Link to="/admin/students" className="btn-secondary">Cancel</Link>
          <button type="submit" className="btn-primary" disabled={isSubmitting}><Save className="h-4 w-4" /> {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create student'}</button>
        </div>
      </form>
    </>
  );
}
