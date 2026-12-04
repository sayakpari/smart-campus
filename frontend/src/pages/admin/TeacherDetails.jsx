import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Mail, Phone, Calendar, Award } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DataTable from '@/components/DataTable.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { teacherService } from '@/services/resources.js';
import { formatDate, initials } from '@/utils/format.js';

export default function TeacherDetails() {
  const { id } = useParams();
  const { data: t, loading, error, reload } = useFetch(() => teacherService.get(id), [id]);
  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !t) return <LoadingSpinner />;

  return (
    <>
      <PageHeader title="Teacher profile" actions={<>
        <Link to="/admin/teachers" className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</Link>
        {!t.isArchived && <Link to={`/admin/teachers/${id}/edit`} className="btn-primary"><Pencil className="h-4 w-4" /> Edit</Link>}
      </>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-xl font-semibold text-primary-800">{initials(t.fullName)}</div>
            <h2 className="mt-3 text-lg font-semibold">{t.fullName}</h2>
            <p className="text-sm text-slate-500">{t.designation} · {t.department?.name}</p>
            <div className="mt-2">{t.isArchived ? <Badge>Archived</Badge> : t.user?.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</div>
          </div>
          <ul className="mt-6 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-400" />{t.user?.email}</li>
            <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-slate-400" />{t.phone || '—'}</li>
            <li className="flex items-center gap-2"><Award className="h-4 w-4 text-slate-400" />{t.qualification || '—'}</li>
            <li className="flex items-center gap-2"><Calendar className="h-4 w-4 text-slate-400" />Joined {formatDate(t.joiningDate)}</li>
          </ul>
          <p className="mt-6 border-t border-slate-100 pt-4 font-mono text-xs text-slate-500">Employee ID: {t.employeeId}</p>
        </Card>
        <Card title="Course assignments" className="lg:col-span-2" bodyClassName="p-0"
          actions={<Link to="/admin/assignments" className="text-sm font-medium text-primary-700 hover:underline">Manage assignments</Link>}>
          <DataTable
            rows={t.assignments}
            empty={<EmptyState title="No courses assigned" message="Assign courses from the Course Assignments page." />}
            columns={[
              { key: 'course', header: 'Course', render: (a) => <span><span className="font-medium">{a.course?.code}</span> {a.course?.title}</span> },
              { key: 'credits', header: 'Credits', render: (a) => a.course?.credits },
              { key: 'semester', header: 'Semester', render: (a) => <span>{a.semester?.name} {a.semester?.academicYear} {a.semester?.isCurrent && <Badge tone="blue">Current</Badge>}</span> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
