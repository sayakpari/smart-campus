import { useEffect, useState } from 'react';
import { Mail, Building2, Calendar, Hash, Save } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import FormInput from '@/components/FormInput.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { studentService, teacherService } from '@/services/resources.js';
import { formatDate, initials } from '@/utils/format.js';
import ChangePasswordCard from './ChangePasswordCard.jsx';

export default function Profile() {
  const { user } = useAuth();
  const isStudent = user.role === 'STUDENT';
  const service = isStudent ? studentService : teacherService;
  const { data: p, loading, error, reload } = useFetch(() => service.me(), []);
  const { run, pending } = useAction();
  const [form, setForm] = useState({ phone: '', extra: '' });

  useEffect(() => {
    if (p) setForm({ phone: p.phone || '', extra: (isStudent ? p.address : p.qualification) || '' });
  }, [p, isStudent]);

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !p) return <LoadingSpinner />;

  const phoneInvalid = form.phone && !/^[+\d][\d\s-]{6,19}$/.test(form.phone);
  const save = async () => {
    const body = isStudent ? { phone: form.phone, address: form.extra } : { phone: form.phone, qualification: form.extra };
    if (await run(() => service.updateMe(body))) reload();
  };

  const facts = isStudent
    ? [[Hash, 'Student ID', p.studentId], [Building2, 'Department', p.department?.name], [Calendar, 'Semester', p.semester], [Calendar, 'Admitted', formatDate(p.admissionDate)], [Calendar, 'Date of birth', formatDate(p.dateOfBirth)]]
    : [[Hash, 'Employee ID', p.employeeId], [Building2, 'Department', p.department?.name], [Hash, 'Designation', p.designation], [Calendar, 'Joined', formatDate(p.joiningDate)]];

  return (
    <>
      <PageHeader title="My profile" description="Contact details can be updated here; other changes are made by the administrator." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-xl font-semibold text-primary-800">{initials(p.fullName)}</div>
            <h2 className="mt-3 text-lg font-semibold">{p.fullName}</h2>
            <p className="flex items-center gap-1 text-sm text-slate-500"><Mail className="h-3.5 w-3.5" />{p.user?.email}</p>
            <Badge tone="blue" className="mt-2">{isStudent ? 'Student' : 'Teacher'}</Badge>
          </div>
          <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-sm">
            {facts.map(([Icon, label, value]) => (
              <div key={label} className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-slate-500"><Icon className="h-4 w-4" />{label}</dt><dd className="text-right font-medium">{value ?? '—'}</dd></div>
            ))}
          </dl>
        </Card>
        <Card title="Contact details">
          <div className="space-y-4">
            <FormInput label="Phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={phoneInvalid ? 'Enter a valid phone number' : undefined} />
            {isStudent
              ? <FormInput as="textarea" label="Address" value={form.extra} maxLength={300} onChange={(e) => setForm({ ...form, extra: e.target.value })} />
              : <FormInput label="Qualification" value={form.extra} maxLength={120} onChange={(e) => setForm({ ...form, extra: e.target.value })} />}
            <button type="button" className="btn-primary" disabled={pending || phoneInvalid} onClick={save}><Save className="h-4 w-4" /> Save</button>
          </div>
        </Card>
        <ChangePasswordCard />
      </div>
    </>
  );
}
