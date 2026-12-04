import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { examService } from '@/services/resources.js';
import { formatDate } from '@/utils/format.js';

export default function StudentExaminations() {
  const list = useListQuery(examService.list, { initialFilters: { status: '' }, limit: 15 });
  return (
    <>
      <PageHeader title="Examinations" description="Examinations scheduled for your enrolled courses." />
      <div className="card">
        <div className="border-b border-slate-100 p-4">
          <FilterPanel onChange={list.setFilter} filters={[{ name: 'status', label: 'Statuses', value: list.filters.status, options: [{ value: 'scheduled', label: 'Scheduled' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }] }]} />
        </div>
        <DataTable loading={list.loading} error={list.error} onRetry={list.reload} rows={list.data} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} columns={[
          { key: 'course', header: 'Course', render: (e) => <span><span className="font-semibold">{e.course?.code}</span> {e.course?.title}</span> },
          { key: 'title', header: 'Examination', render: (e) => <div><p className="font-medium">{e.title}</p><p className="text-xs capitalize text-slate-500">{e.type}</p></div> },
          { key: 'examDate', header: 'Date', render: (e) => formatDate(e.examDate, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) },
          { key: 'marks', header: 'Total / Pass', render: (e) => `${e.totalMarks} / ${e.passingMarks}` },
          { key: 'status', header: 'Status', render: (e) => <div className="flex gap-1"><StatusBadge status={e.status} />{e.isPublished && <Badge tone="green">Result out</Badge>}</div> },
          { key: 'instructions', header: 'Instructions', render: (e) => <span className="line-clamp-2 max-w-xs text-xs text-slate-500">{e.instructions || '—'}</span> },
        ]} />
      </div>
    </>
  );
}
