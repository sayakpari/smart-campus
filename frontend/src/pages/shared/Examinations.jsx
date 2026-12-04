import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2, Send, ClipboardList, Eye } from 'lucide-react';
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
import { useSemesterOptions, useCourseOptions, toOptions, semesterLabel } from '@/hooks/useOptions.js';
import { examService } from '@/services/resources.js';
import { examSchema, toPayload, applyServerErrors } from '@/validators/schemas.js';
import { formatDate, toInputDate } from '@/utils/format.js';

const TYPES = ['quiz', 'assignment', 'midterm', 'final', 'practical', 'other'].map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }));
const STATUSES = [{ value: 'scheduled', label: 'Scheduled' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }];

function ExamFormModal({ open, exam, courses, semesters, onClose, onSaved }) {
  const isEdit = Boolean(exam);
  const { run } = useAction();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(examSchema) });
  useEffect(() => {
    if (open) reset({
      title: exam?.title || '', type: exam?.type || 'midterm', course: exam?.course?._id || '', semester: exam?.semester?._id || semesters?.find((s) => s.isCurrent)?._id || '',
      examDate: toInputDate(exam?.examDate), totalMarks: exam?.totalMarks ?? 100, passingMarks: exam?.passingMarks ?? 40, status: exam?.status || 'scheduled', instructions: exam?.instructions || '',
    });
  }, [open, exam, semesters, reset]);

  const onSubmit = async (values) => {
    const payload = toPayload(values, { dates: ['examDate'] });
    if (isEdit) { delete payload.course; delete payload.semester; }
    const res = await run(() => (isEdit ? examService.update(exam._id, payload) : examService.create(payload)), { onError: (e) => applyServerErrors(setError, e.errors) });
    if (res) { onSaved(); onClose(); }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit examination' : 'New examination'} size="lg"
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="exam-form" className="btn-primary" disabled={isSubmitting}>Save</button></>}>
      <form id="exam-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput label="Title" required className="sm:col-span-2" error={errors.title?.message} {...register('title')} />
        <SelectInput label="Course" required disabled={isEdit} options={toOptions(courses, (c) => `${c.code} - ${c.title}`)} error={errors.course?.message} {...register('course')} />
        <SelectInput label="Semester" required disabled={isEdit} options={toOptions(semesters, semesterLabel)} error={errors.semester?.message} {...register('semester')} />
        <SelectInput label="Type" placeholder={null} options={TYPES} {...register('type')} />
        <FormInput label="Exam date" type="date" required error={errors.examDate?.message} {...register('examDate')} />
        <FormInput label="Total marks" type="number" required error={errors.totalMarks?.message} {...register('totalMarks')} />
        <FormInput label="Passing marks" type="number" required error={errors.passingMarks?.message} {...register('passingMarks')} />
        {isEdit && <SelectInput label="Status" placeholder={null} options={STATUSES} {...register('status')} />}
        <FormInput as="textarea" label="Instructions" className="sm:col-span-2" error={errors.instructions?.message} {...register('instructions')} />
      </form>
    </Modal>
  );
}

export default function Examinations() {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  const { data: semesters } = useSemesterOptions();
  const { data: courses } = useCourseOptions();
  const list = useListQuery(examService.list, { initialFilters: { course: '', semester: '', status: '', isPublished: '' } });
  const { run, pending } = useAction();
  const [form, setForm] = useState({ open: false, exam: null });
  const [confirm, setConfirm] = useState(null);

  const doConfirm = async () => {
    const r = await run(() => (confirm.type === 'publish' ? examService.publish(confirm.exam._id) : examService.remove(confirm.exam._id)));
    setConfirm(null);
    if (r) list.reload();
  };

  const columns = [
    { key: 'title', header: 'Examination', render: (e) => <div><p className="font-medium text-slate-800">{e.title}</p><p className="text-xs capitalize text-slate-500">{e.type}</p></div> },
    { key: 'course', header: 'Course', render: (e) => e.course?.code },
    { key: 'examDate', header: 'Date', render: (e) => formatDate(e.examDate) },
    { key: 'marks', header: 'Total / Pass', render: (e) => `${e.totalMarks} / ${e.passingMarks}` },
    { key: 'entered', header: 'Marks entered', render: (e) => e.resultCount ?? 0 },
    { key: 'status', header: 'Status', render: (e) => <div className="flex gap-1"><StatusBadge status={e.status} />{e.isPublished ? <Badge tone="green">Published</Badge> : <Badge>Unpublished</Badge>}</div> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (e) => (
      <div className="flex justify-end gap-1">
        {isAdmin
          ? <Link to={`/admin/results?examination=${e._id}`} className="btn-ghost btn-sm" aria-label="View results"><Eye className="h-4 w-4" /></Link>
          : <Link to={`/teacher/marks?exam=${e._id}`} className="btn-ghost btn-sm" aria-label="Enter marks"><ClipboardList className="h-4 w-4" /></Link>}
        {!e.isPublished && <button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ open: true, exam: e })} aria-label="Edit"><Pencil className="h-4 w-4" /></button>}
        {isAdmin && !e.isPublished && e.resultCount > 0 && <button type="button" className="btn-ghost btn-sm text-green-700" onClick={() => setConfirm({ type: 'publish', exam: e })} aria-label="Publish results"><Send className="h-4 w-4" /></button>}
        {!e.isPublished && !e.resultCount && <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setConfirm({ type: 'delete', exam: e })} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>}
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Examinations" description={isAdmin ? 'Schedule examinations and publish results.' : 'Examinations for your assigned courses.'}
        actions={<button type="button" className="btn-primary" onClick={() => setForm({ open: true, exam: null })}><Plus className="h-4 w-4" /> New examination</button>} />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by title" className="lg:w-64" />
          <FilterPanel onChange={list.setFilter} filters={[
            { name: 'course', label: 'Courses', value: list.filters.course, options: toOptions(courses, 'code') },
            { name: 'semester', label: 'Semesters', value: list.filters.semester, options: toOptions(semesters, semesterLabel) },
            { name: 'status', label: 'Statuses', value: list.filters.status, options: STATUSES },
            { name: 'isPublished', label: 'Publication', allLabel: 'Any publication', value: list.filters.isPublished, options: [{ value: 'true', label: 'Published' }, { value: 'false', label: 'Unpublished' }] },
          ]} />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <ExamFormModal open={form.open} exam={form.exam} courses={courses} semesters={semesters} onClose={() => setForm({ open: false, exam: null })} onSaved={list.reload} />
      <ConfirmationDialog open={Boolean(confirm)} pending={pending} onCancel={() => setConfirm(null)} onConfirm={doConfirm}
        title={confirm?.type === 'publish' ? 'Publish results?' : 'Delete examination?'}
        tone={confirm?.type === 'publish' ? 'primary' : 'danger'}
        confirmLabel={confirm?.type === 'publish' ? 'Publish' : 'Delete'}
        message={confirm?.type === 'publish'
          ? `Results for "${confirm.exam.title}" (${confirm.exam.resultCount} students) become visible to students, who will be notified. Later changes require the correction workflow.`
          : `"${confirm?.exam.title}" will be permanently deleted.`} />
    </>
  );
}
