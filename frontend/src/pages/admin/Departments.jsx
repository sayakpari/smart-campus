import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2, Power, Eye } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import SearchBar from '@/components/SearchBar.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import ConfirmationDialog from '@/components/ConfirmationDialog.jsx';
import FormInput from '@/components/FormInput.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { departmentService, teacherService } from '@/services/resources.js';
import { departmentSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';

function DepartmentFormModal({ open, department, onClose, onSaved }) {
  const isEdit = Boolean(department);
  const { run } = useAction();
  const teachers = useFetch(() => teacherService.list({ department: department?._id, limit: 100 }), [department?._id], { enabled: isEdit && open });
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(departmentSchema) });

  useEffect(() => {
    if (open) reset({ code: department?.code || '', name: department?.name || '', description: department?.description || '', head: department?.head?._id || '' });
  }, [open, department, reset]);

  const onSubmit = async (values) => {
    const payload = toPayload(values, { nullable: isEdit ? ['head'] : [] });
    if (!isEdit) delete payload.head;
    const res = await run(() => (isEdit ? departmentService.update(department._id, payload) : departmentService.create(payload)), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) { onSaved(); onClose(); }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit department' : 'New department'}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="dept-form" className="btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save'}</button></>}>
      <form id="dept-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormInput label="Code" required placeholder="CSE" error={errors.code?.message} {...register('code')} />
        <FormInput label="Name" required className="sm:col-span-2" error={errors.name?.message} {...register('name')} />
        <FormInput as="textarea" label="Description" className="sm:col-span-3" error={errors.description?.message} {...register('description')} />
        {isEdit && (
          <SelectInput label="Department head" className="sm:col-span-3" placeholder="No head assigned"
            options={(teachers.data || []).map((t) => ({ value: t._id, label: `${t.fullName} (${t.employeeId})` }))} error={errors.head?.message} {...register('head')} />
        )}
      </form>
    </Modal>
  );
}

function DepartmentDetailsModal({ id, onClose }) {
  const { data, loading } = useFetch(() => departmentService.get(id), [id], { enabled: Boolean(id) });
  return (
    <Modal open={Boolean(id)} onClose={onClose} title={data ? `${data.code} - ${data.name}` : 'Department'} size="lg">
      {loading || !data ? <LoadingSpinner /> : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">{data.description || 'No description.'}</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            {Object.entries(data.counts).map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xl font-semibold">{v}</p><p className="text-xs capitalize text-slate-500">{k}</p></div>)}
          </div>
          <p className="text-sm"><span className="text-slate-500">Head:</span> <span className="font-medium">{data.head?.fullName || 'Not assigned'}</span></p>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Courses</h3>
            {data.courses.length ? (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {data.courses.map((c) => <li key={c._id} className="flex justify-between px-3 py-2 text-sm"><span><span className="font-medium">{c.code}</span> {c.title}</span><span className="text-slate-500">{c.credits} cr · L{c.semesterLevel}</span></li>)}
              </ul>
            ) : <p className="text-sm text-slate-500">No courses.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Departments() {
  const list = useListQuery(departmentService.list, { initialFilters: { status: '' } });
  const { run, pending } = useAction();
  const [form, setForm] = useState({ open: false, department: null });
  const [viewId, setViewId] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const doConfirm = async () => {
    const { type, dept } = confirm;
    const res = await run(() => (type === 'delete' ? departmentService.remove(dept._id) : departmentService.setStatus(dept._id, dept.status === 'active' ? 'inactive' : 'active')));
    setConfirm(null);
    if (res) list.reload();
  };

  const columns = [
    { key: 'code', header: 'Code', render: (d) => <span className="font-mono text-xs font-semibold">{d.code}</span> },
    { key: 'name', header: 'Name', render: (d) => <span className="font-medium text-slate-800">{d.name}</span> },
    { key: 'head', header: 'Head', render: (d) => d.head?.fullName || <span className="text-slate-400">—</span> },
    { key: 'counts', header: 'Students / Teachers / Courses', render: (d) => `${d.counts.students} / ${d.counts.teachers} / ${d.counts.courses}` },
    { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (d) => (
      <div className="flex justify-end gap-1">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setViewId(d._id)} aria-label={`View ${d.name}`}><Eye className="h-4 w-4" /></button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ open: true, department: d })} aria-label={`Edit ${d.name}`}><Pencil className="h-4 w-4" /></button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirm({ type: 'status', dept: d })} aria-label="Toggle status"><Power className="h-4 w-4" /></button>
        <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setConfirm({ type: 'delete', dept: d })} aria-label={`Delete ${d.name}`}><Trash2 className="h-4 w-4" /></button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Departments" description="Academic departments, their heads and status." actions={<button type="button" className="btn-primary" onClick={() => setForm({ open: true, department: null })}><Plus className="h-4 w-4" /> New department</button>} />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by name or code" className="sm:w-72" />
          <FilterPanel onChange={list.setFilter} filters={[{ name: 'status', label: 'Statuses', value: list.filters.status, options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] }]} />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <DepartmentFormModal open={form.open} department={form.department} onClose={() => setForm({ open: false, department: null })} onSaved={list.reload} />
      <DepartmentDetailsModal id={viewId} onClose={() => setViewId(null)} />
      <ConfirmationDialog
        open={Boolean(confirm)}
        title={confirm?.type === 'delete' ? 'Delete department?' : confirm?.dept.status === 'active' ? 'Deactivate department?' : 'Activate department?'}
        message={confirm?.type === 'delete'
          ? `${confirm.dept.name} can only be deleted if it has no students, teachers or courses. Otherwise deactivate it.`
          : `${confirm?.dept.name} ${confirm?.dept.status === 'active' ? 'will no longer accept new students, teachers or courses.' : 'will be available again.'}`}
        confirmLabel={confirm?.type === 'delete' ? 'Delete' : 'Confirm'}
        tone={confirm?.type === 'delete' ? 'danger' : 'primary'}
        pending={pending}
        onConfirm={doConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
