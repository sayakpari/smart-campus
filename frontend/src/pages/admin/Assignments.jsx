import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import ConfirmationDialog from '@/components/ConfirmationDialog.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import Badge from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useSemesterOptions, useCourseOptions, toOptions, semesterLabel } from '@/hooks/useOptions.js';
import { assignmentService, teacherService } from '@/services/resources.js';

function AssignModal({ open, onClose, onSaved, semesters }) {
  const { run, pending } = useAction();
  const [values, setValues] = useState({ teacher: '', course: '', semester: '' });
  const teachers = useFetch(() => teacherService.list({ limit: 100 }), [], { enabled: open });
  const courses = useCourseOptions({ isActive: 'true' }, open);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const valid = values.teacher && values.course && values.semester;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    const res = await run(() => assignmentService.create(values));
    if (res) { onSaved(); onClose(); setValues({ teacher: '', course: '', semester: '' }); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Assign teacher to course"
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="assign-form" className="btn-primary" disabled={!valid || pending}>Assign</button></>}>
      <form id="assign-form" onSubmit={submit} className="space-y-4">
        <SelectInput label="Semester" required value={values.semester} onChange={set('semester')} options={toOptions(semesters?.filter((s) => s.status !== 'completed'), semesterLabel)} />
        <SelectInput label="Course" required value={values.course} onChange={set('course')} options={toOptions(courses.data, (c) => `${c.code} - ${c.title}`)} />
        <SelectInput label="Teacher" required value={values.teacher} onChange={set('teacher')} options={toOptions(teachers.data, (t) => `${t.fullName} (${t.department?.code})`)} />
      </form>
    </Modal>
  );
}

export default function Assignments() {
  const { data: semesters } = useSemesterOptions();
  const list = useListQuery(assignmentService.list, { initialFilters: { semester: '' }, limit: 20 });
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const columns = [
    { key: 'course', header: 'Course', render: (a) => <span><span className="font-mono text-xs font-semibold">{a.course?.code}</span> {a.course?.title}</span> },
    { key: 'teacher', header: 'Teacher', render: (a) => <span className="font-medium">{a.teacher?.fullName}</span> },
    { key: 'semester', header: 'Semester', render: (a) => <span>{a.semester?.name} {a.semester?.academicYear} {a.semester?.isCurrent && <Badge tone="blue">Current</Badge>}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (a) => (
      <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setToDelete(a)} aria-label="Remove assignment"><Trash2 className="h-4 w-4" /></button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Course assignments" description="Which teacher teaches which course in each semester. Only assigned teachers can mark attendance and enter marks."
        actions={<button type="button" className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Assign teacher</button>} />
      <div className="card">
        <div className="border-b border-slate-100 p-4">
          <FilterPanel onChange={list.setFilter} filters={[{ name: 'semester', label: 'Semesters', value: list.filters.semester, options: toOptions(semesters, semesterLabel) }]} />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <AssignModal open={open} onClose={() => setOpen(false)} onSaved={list.reload} semesters={semesters} />
      <ConfirmationDialog open={Boolean(toDelete)} title="Remove assignment?" pending={pending} confirmLabel="Remove"
        message={`${toDelete?.teacher?.fullName} will no longer be able to manage ${toDelete?.course?.code}. Existing records are kept.`}
        onCancel={() => setToDelete(null)}
        onConfirm={async () => { const r = await run(() => assignmentService.remove(toDelete._id)); setToDelete(null); if (r) list.reload(); }} />
    </>
  );
}
