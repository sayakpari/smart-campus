import { BookOpen } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { enrollmentService } from '@/services/resources.js';

export default function StudentCourses() {
  const { data, loading, error, reload } = useFetch(() => enrollmentService.mine(), []);
  const active = data?.filter((e) => e.status === 'enrolled') || [];
  const past = data?.filter((e) => e.status !== 'enrolled') || [];

  const CourseCard = ({ e }) => (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-mono text-xs font-semibold text-primary-700">{e.course?.code}</p><h3 className="font-semibold text-slate-900">{e.course?.title}</h3></div>
        <StatusBadge status={e.status} />
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-slate-500">{e.course?.description || 'No description.'}</p>
      <div className="mt-3 flex flex-wrap gap-1.5"><Badge>{e.course?.department?.code}</Badge><Badge>{e.course?.credits} credits</Badge><Badge tone="blue">{e.semester?.name} {e.semester?.academicYear}</Badge></div>
    </div>
  );

  return (
    <>
      <PageHeader title="My courses" description={data ? `${active.length} active · ${active.reduce((s, e) => s + (e.course?.credits || 0), 0)} credits` : undefined} />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {loading && !data && <CardsSkeleton count={3} />}
      {data && !data.length && <div className="card"><EmptyState icon={BookOpen} title="No enrollments yet" message="Your administrator will enroll you into courses." /></div>}
      {active.length > 0 && <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{active.map((e) => <CourseCard key={e._id} e={e} />)}</div>}
      {past.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500">Past & withdrawn</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{past.map((e) => <CourseCard key={e._id} e={e} />)}</div>
        </>
      )}
    </>
  );
}
