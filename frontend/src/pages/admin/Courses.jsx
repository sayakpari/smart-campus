import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2, Eye } from 'lucide-react';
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
import Badge from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useDepartmentOptions, toOptions } from '@/hooks/useOptions.js';
import { courseService } from '@/services/resources.js';
import { courseSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';

const LEVELS = Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `Level ${i + 1}` }));

function CourseFormModal({ open, course, departments, onClose, onSaved }) {
  const isEdit = Boolean(course);
  const { run } = useAction();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(courseSchema) });
  useEffect(() => {
    if (open) reset({
      code: course?.code || '', title: course?.title || '', department: course?.department?._id || '', credits: course?.credits ?? 3,
      semesterLevel: course?.semesterLevel ?? 1, description: course?.description || '', isActive: course?.isActive ?? true,
    });
  }, [open, course, reset]);

  const onSubmit = async (values) => {
    const res = await run(() => (isEdit ? courseService.update(course._id, toPayload(values)) : courseService.create(toPayload(values))), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) { onSaved(); onClose(); }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit course' : 'New course'} size="lg"
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="course-form" className="btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save'}</button></>}>
      <form id="course-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput label="Course code" required placeholder="CS201" error={errors.code?.message} {...register('code')} />
        <FormInput label="Title" required error={errors.title?.message} {...register('title')} />
        <SelectInput label="Department" required options={toOptions(departments, (d) => `${d.code} - ${d.name}`)} error={errors.department?.message} {...register('department')} />
        <div className="grid grid-cols-2 gap-4">
          <FormInput label="Credits" type="number" step="0.5" required error={errors.credits?.message} {...register('credits')} />
          <FormInput label="Semester level" type="number" required error={errors.semesterLevel?.message} {...register('semesterLevel')} />
        </div>
        <FormInput as="textarea" label="Description" className="sm:col-span-2" error={errors.description?.message} {...register('description')} />
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register('isActive')} /> Course is active</label>
      </form>
    </Modal>
  );
}

function CourseDetailsModal({ id, onClose }) {
  const { data, loading } = useFetch(() => courseService.get(id), [id], { enabled: Boolean(id) });
  return (
    <Modal open={Boolean(id)} onClose={onClose} title={data ? `${data.code} - ${data.title}` : 'Course'} size="lg">
      {loading || !data ? <LoadingSpinner /> : (
        <div className="space-y-4 text-sm">
          <p className="text-slate-600">{data.description || 'No description.'}</p>
          <div className="flex flex-wrap gap-2"><Badge tone="blue">{data.department?.name}</Badge><Badge>{data.credits} credits</Badge><Badge>Level {data.semesterLevel}</Badge>{data.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</div>
          <div>
            <h3 className="mb-2 font-semibold">Teaching assignments</h3>
            {data.assignments.length ? (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {data.assignments.map((a) => <li key={a._id} className="flex justify-between px-3 py-2"><span>{a.teacher?.fullName}</span><span className="text-slate-500">{a.semester?.name} {a.semester?.academicYear}</span></li>)}
              </ul>
            ) : <p className="text-slate-500">No teacher assigned yet.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Courses() {
  const list = useListQuery(courseService.list, { initialFilters: { department: '', semesterLevel: '', isActive: '' } });
  const { data: departments } = useDepartmentOptions();
  const { run, pending } = useAction();
  const [form, setForm] = useState({ open: false, course: null });
  const [viewId, setViewId] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const columns = [
    { key: 'code', header: 'Code', render: (c) => <span className="font-mono text-xs font-semibold">{c.code}</span> },
    { key: 'title', header: 'Title', render: (c) => <span className="font-medium text-slate-800">{c.title}</span> },
    { key: 'department', header: 'Dept', render: (c) => c.department?.code },
    { key: 'credits', header: 'Credits' },
    { key: 'semesterLevel', header: 'Level' },
    { key: 'teachers', header: 'Teacher(s)', render: (c) => c.teachers?.map((t) => t.fullName).join(', ') || <span className="text-slate-400">Unassigned</span> },
    { key: 'enrolledCount', header: 'Enrolled' },
    { key: 'isActive', header: 'Status', render: (c) => (c.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>) },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (c) => (
      <div className="flex justify-end gap-1">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setViewId(c._id)} aria-label={`View ${c.code}`}><Eye className="h-4 w-4" /></button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ open: true, course: c })} aria-label={`Edit ${c.code}`}><Pencil className="h-4 w-4" /></button>
        <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setToDelete(c)} aria-label={`Delete ${c.code}`}><Trash2 className="h-4 w-4" /></button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Courses" description="Course catalogue with current-semester teachers and enrollment." actions={<button type="button" className="btn-primary" onClick={() => setForm({ open: true, course: null })}><Plus className="h-4 w-4" /> New course</button>} />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by code or title" className="lg:w-72" />
          <FilterPanel onChange={list.setFilter} filters={[
            { name: 'department', label: 'Departments', value: list.filters.department, options: toOptions(departments, 'code') },
            { name: 'semesterLevel', label: 'Levels', value: list.filters.semesterLevel, options: LEVELS },
            { name: 'isActive', label: 'Statuses', value: list.filters.isActive, options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] },
          ]} />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <CourseFormModal open={form.open} course={form.course} departments={departments} onClose={() => setForm({ open: false, course: null })} onSaved={list.reload} />
      <CourseDetailsModal id={viewId} onClose={() => setViewId(null)} />
      <ConfirmationDialog open={Boolean(toDelete)} title="Delete course?" pending={pending}
        message={`${toDelete?.code} can only be deleted if it has no enrollments, assignments or examinations. Otherwise mark it inactive.`}
        confirmLabel="Delete" onCancel={() => setToDelete(null)}
        onConfirm={async () => { const r = await run(() => courseService.remove(toDelete._id)); setToDelete(null); if (r) list.reload(); }} />
    </>
  );
}
