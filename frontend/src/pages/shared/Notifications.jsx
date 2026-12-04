import { useNavigate } from 'react-router-dom';
import { CheckCheck, Trash2, Bell, Megaphone, Award, ClipboardCheck, UserCheck, Info } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import { Skeleton } from '@/components/LoadingSpinner.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useAction } from '@/hooks/useAction.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { notificationService } from '@/services/resources.js';
import { timeAgo } from '@/utils/format.js';

const ICONS = { announcement: Megaphone, result: Award, attendance: ClipboardCheck, enrollment: UserCheck, account: Info, system: Bell };

export default function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const list = useListQuery(notificationService.list, { initialFilters: { unread: '' }, limit: 15 });
  const { run, pending } = useAction();

  const open = async (n) => {
    if (!n.isRead) await run(() => notificationService.markRead(n._id), { success: false });
    if (n.link) {
      const base = `/${user.role.toLowerCase()}`;
      navigate(n.link.startsWith(base) ? n.link : n.link === '/announcements' ? `${base}/announcements` : base);
    } else list.reload();
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        description={list.meta ? `${list.meta.unreadCount} unread` : undefined}
        actions={<button type="button" className="btn-secondary" disabled={pending || !list.meta?.unreadCount} onClick={async () => { if (await run(() => notificationService.markAllRead())) list.reload(); }}><CheckCheck className="h-4 w-4" /> Mark all as read</button>}
      />
      <div className="card">
        <div className="border-b border-slate-100 p-4">
          <FilterPanel onChange={list.setFilter} filters={[{ name: 'unread', label: 'Notifications', allLabel: 'All notifications', value: list.filters.unread, options: [{ value: 'true', label: 'Unread only' }, { value: 'false', label: 'Read only' }] }]} />
        </div>
        {list.error && <ErrorState message={list.error.message} onRetry={list.reload} />}
        {list.loading && !list.data && <div className="space-y-3 p-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
        {list.data && !list.data.length && <EmptyState icon={Bell} title="You're all caught up" message="New notifications will appear here." />}
        <ul className="divide-y divide-slate-100">
          {list.data?.map((n) => {
            const Icon = ICONS[n.type] || Bell;
            return (
              <li key={n._id} className={`flex items-start gap-3 px-4 py-3 ${n.isRead ? '' : 'bg-primary-50/40'}`}>
                <div className={`mt-0.5 rounded-full p-2 ${n.isRead ? 'bg-slate-100 text-slate-500' : 'bg-primary-100 text-primary-700'}`}><Icon className="h-4 w-4" aria-hidden /></div>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => open(n)}>
                  <p className={`text-sm ${n.isRead ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>{n.title}</p>
                  <p className="truncate text-sm text-slate-500">{n.message}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
                </button>
                {!n.isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary-600" aria-label="Unread" />}
                <button type="button" className="btn-ghost btn-sm" aria-label="Delete notification" onClick={async () => { if (await run(() => notificationService.remove(n._id), { success: false })) list.reload(); }}><Trash2 className="h-4 w-4" /></button>
              </li>
            );
          })}
        </ul>
        <Pagination meta={list.meta} onPageChange={list.setPage} />
      </div>
    </>
  );
}
