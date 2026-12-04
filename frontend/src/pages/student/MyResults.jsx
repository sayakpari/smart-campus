import { Award, Percent, FileText } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DashboardCard from '@/components/DashboardCard.jsx';
import DataTable from '@/components/DataTable.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { resultService } from '@/services/resources.js';
import { formatDate, formatPercent } from '@/utils/format.js';

export default function MyResults() {
  const { data, loading, error, reload } = useFetch(() => resultService.mine(), []);
  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !data) return (<><PageHeader title="My results" /><CardsSkeleton count={3} /></>);

  return (
    <>
      <PageHeader title="My results" description="Only results published by the examination office are shown." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <DashboardCard title="Published results" value={data.summary.total} icon={FileText} />
        <DashboardCard title="Average grade point" value={data.summary.averageGradePoint ?? '—'} icon={Award} accent="amber" />
        <DashboardCard title="Pass rate" value={formatPercent(data.summary.passRate)} icon={Percent} accent="green" />
      </div>
      {!data.courses.length && <div className="card mt-6"><EmptyState icon={Award} title="No published results yet" message="Results appear here once they are published." /></div>}
      <div className="mt-6 space-y-6">
        {data.courses.map((c) => (
          <Card key={c.course._id} title={`${c.course.code} · ${c.course.title}`} description={`${c.course.credits} credits`} bodyClassName="p-0">
            <DataTable rows={c.results} columns={[
              { key: 'exam', header: 'Examination', render: (r) => <div><p className="font-medium">{r.examination?.title}</p><p className="text-xs capitalize text-slate-500">{r.examination?.type} · {formatDate(r.examination?.examDate)}</p></div> },
              { key: 'marks', header: 'Marks', render: (r) => (r.isAbsent ? <Badge tone="amber">Absent</Badge> : <span className="font-medium">{r.marksObtained} / {r.examination?.totalMarks}</span>) },
              { key: 'percentage', header: '%', render: (r) => formatPercent(r.percentage) },
              { key: 'grade', header: 'Grade', render: (r) => <span className="text-base font-semibold">{r.grade}</span> },
              { key: 'gp', header: 'Grade point', render: (r) => r.gradePoint },
              { key: 'status', header: 'Result', render: (r) => <StatusBadge status={r.isPass ? 'pass' : 'fail'} /> },
            ]} />
          </Card>
        ))}
      </div>
    </>
  );
}
