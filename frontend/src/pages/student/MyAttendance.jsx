import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DashboardCard from '@/components/DashboardCard.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import { ClipboardCheck, CircleCheck, Clock, CircleX } from 'lucide-react';
import { useFetch } from '@/hooks/useFetch.js';
import { useListQuery } from '@/hooks/useListQuery.js';
import { attendanceService } from '@/services/resources.js';
import { formatDate, formatPercent } from '@/utils/format.js';

export default function MyAttendance() {
  const summary = useFetch(() => attendanceService.mySummary(), []);
  const history = useListQuery(attendanceService.list, { initialFilters: { course: '', status: '' }, limit: 15 });

  if (summary.error) return <ErrorState message={summary.error.message} onRetry={summary.reload} />;
  const s = summary.data;

  return (
    <>
      <PageHeader title="My attendance" description={s ? `Attendance % = attended sessions ÷ total marked sessions${s.lateCountsAsPresent ? ' (late counts as attended)' : ''}. Required: ${s.threshold}%.` : undefined} />
      {!s ? <CardsSkeleton /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardCard title="Overall" value={formatPercent(s.overall.percentage)} icon={ClipboardCheck} accent={s.overall.percentage === null || s.overall.percentage >= s.threshold ? 'green' : 'red'} hint={`${s.overall.total} sessions`} />
          <DashboardCard title="Present" value={s.overall.present} icon={CircleCheck} accent="green" />
          <DashboardCard title="Late" value={s.overall.late} icon={Clock} accent="amber" />
          <DashboardCard title="Absent" value={s.overall.absent} icon={CircleX} accent="red" />
        </div>
      )}
      <Card className="mt-6" title="By course" bodyClassName="p-0">
        <DataTable loading={summary.loading} rows={s?.items} rowKey={(r) => r.course?._id} columns={[
          { key: 'course', header: 'Course', render: (r) => <span><span className="font-semibold">{r.course?.code}</span> {r.course?.title}</span> },
          { key: 'present', header: 'Present' }, { key: 'late', header: 'Late' }, { key: 'absent', header: 'Absent' }, { key: 'total', header: 'Total' },
          { key: 'percentage', header: 'Attendance', render: (r) => (
            <div className="flex items-center gap-2">
              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${r.percentage >= s.threshold ? 'bg-green-500' : 'bg-red-500'}`} style={{ width: `${r.percentage || 0}%` }} /></div>
              <Badge tone={r.percentage >= s.threshold ? 'green' : 'red'}>{formatPercent(r.percentage)}</Badge>
            </div>
          ) },
        ]} />
      </Card>
      <Card className="mt-6" title="Attendance history" bodyClassName="p-0"
        actions={<FilterPanel onChange={history.setFilter} filters={[
          { name: 'course', label: 'Courses', value: history.filters.course, options: (s?.items || []).map((i) => ({ value: i.course?._id, label: i.course?.code })) },
          { name: 'status', label: 'Statuses', value: history.filters.status, options: [{ value: 'present', label: 'Present' }, { value: 'late', label: 'Late' }, { value: 'absent', label: 'Absent' }] },
        ]} />}>
        <DataTable loading={history.loading} error={history.error} onRetry={history.reload} rows={history.data} footer={<Pagination meta={history.meta} onPageChange={history.setPage} />} columns={[
          { key: 'date', header: 'Date', render: (a) => formatDate(a.date, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) },
          { key: 'course', header: 'Course', render: (a) => a.course?.code },
          { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
          { key: 'remarks', header: 'Remarks', render: (a) => a.remarks || '—' },
        ]} />
      </Card>
    </>
  );
}
