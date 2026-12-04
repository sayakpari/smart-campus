import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import SearchBar from '@/components/SearchBar.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import ConfirmationDialog from '@/components/ConfirmationDialog.jsx';
import FormInput from '@/components/FormInput.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useAction } from '@/hooks/useAction.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useDepartmentOptions, useCourseOptions, toOptions } from '@/hooks/useOptions.js';
import { announcementService } from '@/services/resources.js';
import { announcementSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';
import { formatDate } from '@/utils/format.js';
import { AnnouncementList } from './AnnouncementsFeed.jsx';

const ADMIN_AUDIENCES = [
  { value: 'all', label: 'Everyone' }, { value: 'students', label: 'All students' }, { value: 'teachers', label: 'All teachers' },
  { value: 'department', label: 'A department' }, { value: 'course', label: 'A course' },
];
const PRIORITIES = [{ value: 'normal', label: 'Normal' }, { value: 'important', label: 'Important' }, { value: 'urgent', label: 'Urgent' }];
const toLocalInput = (d) => (d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

function AnnouncementFormModal({ open, item, isAdmin, onClose, onSaved }) {
  const isEdit = Boolean(item);
  const { run } = useAction();
  const { data: departments } = useDepartmentOptions(isAdmin && open);
  const { data: courses } = useCourseOptions({}, open);
  const { register, handleSubmit, reset, watch, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(announcementSchema) });
  const audience = watch('audience');

  useEffect(() => {
    if (open) reset({
      title: item?.title || '', body: item?.body || '', audience: item?.audience || (isAdmin ? 'all' : 'course'),
      course: item?.course?._id || '', department: item?.department?._id || '', priority: item?.priority || 'normal',
      publishAt: toLocalInput(item?.publishAt), expiresAt: toLocalInput(item?.expiresAt),
    });
  }, [open, item, isAdmin, reset]);

  const onSubmit = async (values) => {
    const payload = toPayload(values, { dates: ['publishAt', 'expiresAt'], nullable: isEdit ? ['expiresAt'] : [] });
    if (payload.audience !== 'course') delete payload.course;
    if (payload.audience !== 'department') delete payload.department;
    const res = await run(() => (isEdit ? announcementService.update(item._id, payload) : announcementService.create(payload)), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) { onSaved(); onClose(); }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit announcement' : 'New announcement'} size="lg"
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="ann-form" className="btn-primary" disabled={isSubmitting}>{isEdit ? 'Save' : 'Publish'}</button></>}>
      <form id="ann-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput label="Title" required className="sm:col-span-2" error={errors.title?.message} {...register('title')} />
        <FormInput as="textarea" label="Message" required className="sm:col-span-2" rows={5} error={errors.body?.message} {...register('body')} />
        <SelectInput label="Audience" placeholder={null} options={isAdmin ? ADMIN_AUDIENCES : ADMIN_AUDIENCES.filter((a) => a.value === 'course')} {...register('audience')} />
        <SelectInput label="Priority" placeholder={null} options={PRIORITIES} {...register('priority')} />
        {audience === 'course' && <SelectInput label="Course" required className="sm:col-span-2" options={toOptions(courses, (c) => `${c.code} - ${c.title}`)} error={errors.course?.message} {...register('course')} />}
        {audience === 'department' && <SelectInput label="Department" required className="sm:col-span-2" options={toOptions(departments, (d) => `${d.code} - ${d.name}`)} error={errors.department?.message} {...register('department')} />}
        <FormInput label="Publish at" type="datetime-local" hint="Leave empty to publish now." error={errors.publishAt?.message} {...register('publishAt')} />
        <FormInput label="Expires at" type="datetime-local" hint="Optional." error={errors.expiresAt?.message} {...register('expiresAt')} />
      </form>
    </Modal>
  );
}

export default function AnnouncementsManage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  const [tab, setTab] = useState(isAdmin ? 'manage' : 'feed');
  const list = useListQuery(announcementService.list, { initialFilters: { audience: '', archived: '' } });
  const feed = useListQuery(announcementService.feed, { limit: 10 });
  const { run, pending } = useAction();
  const [form, setForm] = useState({ open: false, item: null });
  const [toDelete, setToDelete] = useState(null);

  const columns = [
    { key: 'title', header: 'Title', render: (a) => <span className="font-medium text-slate-800">{a.title}</span> },
    { key: 'audience', header: 'Audience', render: (a) => <Badge tone="blue">{a.audience === 'course' ? a.course?.code : a.audience === 'department' ? a.department?.code : a.audience}</Badge> },
    { key: 'priority', header: 'Priority', render: (a) => <StatusBadge status={a.priority} /> },
    { key: 'publishAt', header: 'Publish', render: (a) => formatDate(a.publishAt) },
    { key: 'expiresAt', header: 'Expires', render: (a) => formatDate(a.expiresAt) },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (a) => (
      <div className="flex justify-end gap-1">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ open: true, item: a })} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
        {a.isArchived
          ? <button type="button" className="btn-ghost btn-sm" aria-label="Restore" onClick={async () => { if (await run(() => announcementService.restore(a._id))) list.reload(); }}><ArchiveRestore className="h-4 w-4" /></button>
          : <button type="button" className="btn-ghost btn-sm" aria-label="Archive" onClick={async () => { if (await run(() => announcementService.archive(a._id))) list.reload(); }}><Archive className="h-4 w-4" /></button>}
        <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setToDelete(a)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Announcements" description={isAdmin ? 'Publish notices to everyone or targeted groups.' : 'Read notices and post announcements to your courses.'}
        actions={<button type="button" className="btn-primary" onClick={() => setForm({ open: true, item: null })}><Plus className="h-4 w-4" /> New announcement</button>} />
      <div className="mb-4 flex gap-1 rounded-lg bg-slate-100 p-1 sm:w-fit" role="tablist">
        {[['feed', 'My feed'], ['manage', isAdmin ? 'Manage all' : 'My posts']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium ${tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>{l}</button>
        ))}
      </div>
      {tab === 'feed' ? <AnnouncementList list={feed} /> : (
        <div className="card">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by title" className="sm:w-72" />
            <FilterPanel onChange={list.setFilter} filters={[
              ...(isAdmin ? [{ name: 'audience', label: 'Audiences', value: list.filters.audience, options: ADMIN_AUDIENCES }] : []),
              { name: 'archived', label: 'Records', allLabel: 'Current', value: list.filters.archived, options: [{ value: 'true', label: 'Archived' }] },
            ]} />
          </div>
          <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
        </div>
      )}
      <AnnouncementFormModal open={form.open} item={form.item} isAdmin={isAdmin} onClose={() => setForm({ open: false, item: null })} onSaved={() => { list.reload(); feed.reload(); }} />
      <ConfirmationDialog open={Boolean(toDelete)} title="Delete announcement?" message="This permanently removes the announcement. Archive it instead to keep a record." confirmLabel="Delete" pending={pending}
        onCancel={() => setToDelete(null)} onConfirm={async () => { const r = await run(() => announcementService.remove(toDelete._id)); setToDelete(null); if (r) { list.reload(); feed.reload(); } }} />
    </>
  );
}
