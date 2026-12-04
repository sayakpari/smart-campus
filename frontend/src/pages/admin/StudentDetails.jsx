import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Mail, Phone, MapPin, Calendar } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DataTable from '@/components/DataTable.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { studentService, attendanceService, resultService } from '@/services/resources.js';
import { formatDate, formatPercent, initials, capitalize } from '@/utils/format.js';

export default function StudentDetails() {
  const { id } = useParams();
  const { data: s, loading, error, reload } = useFetch(() => studentService.get(id), [id]);
  const attendance = useFetch(() => attendanceService.studentSummary(id), [id]);
  const results = useFetch(() => resultService.list({ student: id, limit: 50 }), [id]);

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !s) return <LoadingSpinner />;

  const info = [
    [Mail, s.user?.email], [Phone, s.phone || '—'], [MapPin, s.address || '—'], [Calendar, `Born ${formatDate(s.dateOfBirth)}`],
  ];

  return (
    <>
      <PageHeader
        title="Student profile"
        actions={<>
          <Link to="/admin/students" className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</Link>
          {!s.isArchived && <Link to={`/admin/students/${id}/edit`} className="btn-primary"><Pencil className="h-4 w-4" /> Edit</Link>}
        </>}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-xl font-semibold text-primary-800">{initials(s.fullName)}</div>
            <h2 className="mt-3 text-lg font-semibold text-slate-900">{s.fullName}</h2>
            <p className="font-mono text-sm text-slate-500">{s.studentId}</p>
            <div className="mt-2 flex gap-1">
              {s.isArchived ? <Badge>Archived</Badge> : s.user?.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}
              <Badge tone="blue">{s.department?.code} · Sem {s.semester}</Badge>
            </div>
          </div>
          <ul className="mt-6 space-y-2.5 text-sm">
            {info.map(([Icon, text], i) => <li key={i} className="flex items-center gap-2 text-slate-600"><Icon className="h-4 w-4 text-slate-400" />{text}</li>)}
          </ul>
          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
            <div><dt className="text-slate-500">Department</dt><dd className="font-medium">{s.department?.name}</dd></div>
            <div><dt className="text-slate-500">Admitted</dt><dd className="font-medium">{formatDate(s.admissionDate)}</dd></div>
            <div><dt className="text-slate-500">Gender</dt><dd className="font-medium">{s.gender ? capitalize(s.gender.replace(/_/g, ' ')) : '—'}</dd></div>
            <div><dt className="text-slate-500">Attendance</dt><dd className="font-medium">{formatPercent(attendance.data?.overall?.percentage)}</dd></div>
          </dl>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card title="Enrollments" bodyClassName="p-0">
            <DataTable
              rows={s.enrollments}
              columns={[
                { key: 'course', header: 'Course', render: (e) => <span><span className="font-medium">{e.course?.code}</span> {e.course?.title}</span> },
                { key: 'semester', header: 'Semester', render: (e) => `${e.semester?.name} ${e.semester?.academicYear}` },
                { key: 'credits', header: 'Credits', render: (e) => e.course?.credits },
                { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status} /> },
              ]}
            />
          </Card>
          <Card title="Attendance by course" bodyClassName="p-0">
            <DataTable
              loading={attendance.loading}
              error={attendance.error}
              rows={attendance.data?.items}
              rowKey="course"
              columns={[
                { key: 'course', header: 'Course', render: (r) => r.course?.code },
                { key: 'present', header: 'Present' }, { key: 'late', header: 'Late' }, { key: 'absent', header: 'Absent' },
                { key: 'percentage', header: '%', render: (r) => <Badge tone={r.percentage >= (attendance.data?.threshold ?? 75) ? 'green' : 'red'}>{formatPercent(r.percentage)}</Badge> },
              ]}
            />
          </Card>
          <Card title="Examination results" bodyClassName="p-0">
            <DataTable
              loading={results.loading}
              error={results.error}
              rows={results.data}
              columns={[
                { key: 'exam', header: 'Examination', render: (r) => <span><span className="font-medium">{r.course?.code}</span> · {r.examination?.title}</span> },
                { key: 'marks', header: 'Marks', render: (r) => `${r.marksObtained}/${r.examination?.totalMarks}` },
                { key: 'grade', header: 'Grade', render: (r) => <span className="font-semibold">{r.grade}</span> },
                { key: 'pass', header: 'Result', render: (r) => <StatusBadge status={r.isPass ? 'pass' : 'fail'} /> },
                { key: 'pub', header: 'Published', render: (r) => (r.isPublished ? <Badge tone="green">Yes</Badge> : <Badge>No</Badge>) },
              ]}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
