import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2, Star } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import ConfirmationDialog from '@/components/ConfirmationDialog.jsx';
import FormInput from '@/components/FormInput.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useAction } from '@/hooks/useAction.js';
import { semesterService } from '@/services/resources.js';
import { semesterSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';
import { formatDate, toInputDate } from '@/utils/format.js';

const STATUSES = [{ value: 'upcoming', label: 'Upcoming' }, { value: 'active', label: 'Active' }, { value: 'completed', label: 'Completed' }];

function SemesterFormModal({ open, semester, onClose, onSaved }) {
  const isEdit = Boolean(semester);
  const { run } = useAction();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(semesterSchema) });
  useEffect(() => {
    if (open) reset({
      name: semester?.name || '', academicYear: semester?.academicYear || '', startDate: toInputDate(semester?.startDate), endDate: toInputDate(semester?.endDate),
      status: semester?.status || 'upcoming', isCurrent: semester?.isCurrent || false,
    });
  }, [open, semester, reset]);
  const onSubmit = async (values) => {
    const payload = toPayload(values, { dates: ['startDate', 'endDate'] });
    const res = await run(() => (isEdit ? semesterService.update(semester._id, payload) : semesterService.create(payload)), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) { onSaved(); onClose(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit semester' : 'New semester'}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="sem-form" className="btn-primary" disabled={isSubmitting}>Save</button></>}>
      <form id="sem-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput label="Name" required placeholder="Fall" error={errors.name?.message} {...register('name')} />
        <FormInput label="Academic year" required placeholder="2026-2027" error={errors.academicYear?.message} {...register('academicYear')} />
        <FormInput label="Start date" type="date" required error={errors.startDate?.message} {...register('startDate')} />
        <FormInput label="End date" type="date" required error={errors.endDate?.message} {...register('endDate')} />
        <SelectInput label="Status" placeholder={null} options={STATUSES} {...register('status')} />
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register('isCurrent')} /> Set as current semester</label>
      </form>
    </Modal>
  );
}

export default function Semesters() {
  const list = useListQuery(semesterService.list);
  const { run, pending } = useAction();
  const [form, setForm] = useState({ open: false, semester: null });
  const [toDelete, setToDelete] = useState(null);

  const columns = [
    { key: 'name', header: 'Semester', render: (s) => <span className="font-medium">{s.name} {s.isCurrent && <Badge tone="blue" className="ml-1">Current</Badge>}</span> },
    { key: 'academicYear', header: 'Academic year' },
    { key: 'dates', header: 'Period', render: (s) => `${formatDate(s.startDate)} – ${formatDate(s.endDate)}` },
    { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (s) => (
      <div className="flex justify-end gap-1">
        {!s.isCurrent && <button type="button" className="btn-ghost btn-sm" title="Set as current" onClick={async () => { if (await run(() => semesterService.setCurrent(s._id))) list.reload(); }} aria-label="Set as current"><Star className="h-4 w-4" /></button>}
        <button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ open: true, semester: s })} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
        <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setToDelete(s)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Semesters" description="Academic terms and years. The current semester drives dashboards and defaults." actions={<button type="button" className="btn-primary" onClick={() => setForm({ open: true, semester: null })}><Plus className="h-4 w-4" /> New semester</button>} />
      <div className="card">
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <SemesterFormModal open={form.open} semester={form.semester} onClose={() => setForm({ open: false, semester: null })} onSaved={list.reload} />
      <ConfirmationDialog open={Boolean(toDelete)} title="Delete semester?" pending={pending} confirmLabel="Delete"
        message="Semesters with enrollments, assignments or examinations cannot be deleted; mark them completed instead."
        onCancel={() => setToDelete(null)}
        onConfirm={async () => { const r = await run(() => semesterService.remove(toDelete._id)); setToDelete(null); if (r) list.reload(); }} />
    </>
  );
}
