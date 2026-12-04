import { Megaphone } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Pagination from '@/components/Pagination.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import { Skeleton } from '@/components/LoadingSpinner.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { announcementService } from '@/services/resources.js';
import { formatDate } from '@/utils/format.js';

const audienceLabel = (a) => (a.audience === 'course' ? a.course?.code : a.audience === 'department' ? a.department?.code : a.audience);

export function AnnouncementList({ list }) {
  if (list.error) return <ErrorState message={list.error.message} onRetry={list.reload} />;
  if (list.loading && !list.data) return <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>;
  if (!list.data?.length) return <div className="card"><EmptyState icon={Megaphone} title="No announcements" message="Announcements targeted to you will appear here." /></div>;
  return (
    <div className="space-y-3">
      {list.data.map((a) => (
        <article key={a._id} className={`card p-5 ${a.priority === 'urgent' ? 'border-l-4 border-l-red-500' : a.priority === 'important' ? 'border-l-4 border-l-amber-500' : ''}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-semibold text-slate-900">{a.title}</h2>
            <div className="flex gap-1">{a.priority !== 'normal' && <StatusBadge status={a.priority} />}<Badge tone="blue">{audienceLabel(a)}</Badge></div>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{a.body}</p>
          <p className="mt-3 text-xs text-slate-400">{a.createdBy?.name} · {formatDate(a.publishAt)}{a.expiresAt && ` · until ${formatDate(a.expiresAt)}`}</p>
        </article>
      ))}
      <div className="card"><Pagination meta={list.meta} onPageChange={list.setPage} /></div>
    </div>
  );
}

export default function AnnouncementsFeed() {
  const list = useListQuery(announcementService.feed, { limit: 10 });
  return (
    <>
      <PageHeader title="Announcements" description="Notices from the university, your departments and your courses." />
      <AnnouncementList list={list} />
    </>
  );
}
