import { useMemo, useState } from 'react';
import { Plus, UserMinus } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import ConfirmationDialog from '@/components/ConfirmationDialog.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import SearchBar from '@/components/SearchBar.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useSemesterOptions, useCourseOptions, toOptions, semesterLabel } from '@/hooks/useOptions.js';
import { enrollmentService, studentService } from '@/services/resources.js';
import { formatDate } from '@/utils/format.js';

function EnrollModal({ open, onClose, onSaved, semesters, courses }) {
  const { run, pending } = useAction();
  const [semester, setSemester] = useState('');
  const [courseId, setCourseId] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState('');
  const [result, setResult] = useState(null);
  const course = courses?.find((c) => c._id === courseId);

  // Candidate students: same department, semester >= course level.
  const candidates = useFetch(
    () => studentService.list({ department: course.department._id, limit: 100 }),
    [courseId],
    { enabled: Boolean(course) },
  );
  const eligible = useMemo(
    () => (candidates.data || [])
      .filter((s) => s.semester >= (course?.semesterLevel || 0) && s.user?.isActive)
      .filter((s) => !search || `${s.fullName} ${s.studentId}`.toLowerCase().includes(search.toLowerCase())),
    [candidates.data, course, search],
  );

  const toggle = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const reset = () => { setSelected(new Set()); setResult(null); setSearch(''); };
  const close = () => { reset(); setCourseId(''); setSemester(''); onClose(); };

  const submit = async () => {
    const res = await run(() => enrollmentService.create({ course: courseId, semester, students: [...selected] }));
    if (res) { setResult(res.data); setSelected(new Set()); onSaved(); }
  };

  return (
    <Modal open={open} onClose={close} title="Enroll students" size="lg"
      footer={<><button type="button" className="btn-secondary" onClick={close}>Close</button>
        <button type="button" className="btn-primary" disabled={!selected.size || !semester || pending} onClick={submit}>Enroll {selected.size || ''} student{selected.size === 1 ? '' : 's'}</button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectInput label="Semester" required value={semester} onChange={(e) => setSemester(e.target.value)} options={toOptions(semesters?.filter((s) => s.status !== 'completed'), semesterLabel)} />
          <SelectInput label="Course" required value={courseId} onChange={(e) => { setCourseId(e.target.value); reset(); }} options={toOptions(courses, (c) => `${c.code} - ${c.title} (L${c.semesterLevel})`)} />
        </div>
        {result && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <p className="font-medium text-slate-800">{result.enrolled} enrolled, {result.skipped.length} skipped</p>
            {result.skipped.length > 0 && <ul className="mt-1 list-disc pl-5 text-slate-600">{result.skipped.map((s) => <li key={s.student}>{s.name || s.student}: {s.reason}</li>)}</ul>}
          </div>
        )}
        {course && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm text-slate-600">Eligible students in <span className="font-medium">{course.department?.code}</span> (semester ≥ {course.semesterLevel})</p>
              <button type="button" className="text-sm font-medium text-primary-700 hover:underline" onClick={() => setSelected(new Set(eligible.map((s) => s._id)))}>Select all</button>
            </div>
            <SearchBar value={search} onChange={setSearch} placeholder="Filter students" className="mb-2" />
            {candidates.loading ? <LoadingSpinner /> : (
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {eligible.length === 0 && <li className="p-3 text-sm text-slate-500">No eligible students.</li>}
                {eligible.map((s) => (
                  <li key={s._id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                      <input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={selected.has(s._id)} onChange={() => toggle(s._id)} />
                      <span className="flex-1 text-sm"><span className="font-medium">{s.fullName}</span> <span className="text-slate-500">· {s.studentId} · Sem {s.semester}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function Enrollments() {
  const { data: semesters } = useSemesterOptions();
  const { data: courses } = useCourseOptions({ isActive: 'true' });
  const list = useListQuery(enrollmentService.list, { initialFilters: { semester: '', course: '', status: '' }, limit: 15 });
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [toWithdraw, setToWithdraw] = useState(null);

  const columns = [
    { key: 'student', header: 'Student', render: (e) => <div><p className="font-medium">{e.student?.fullName}</p><p className="font-mono text-xs text-slate-500">{e.student?.studentId}</p></div> },
    { key: 'course', header: 'Course', render: (e) => <span><span className="font-semibold">{e.course?.code}</span> {e.course?.title}</span> },
    { key: 'semester', header: 'Semester', render: (e) => `${e.semester?.name} ${e.semester?.academicYear}` },
    { key: 'enrolledAt', header: 'Enrolled', render: (e) => formatDate(e.enrolledAt) },
    { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status} /> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (e) => e.status === 'enrolled' && (
      <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setToWithdraw(e)} aria-label="Withdraw"><UserMinus className="h-4 w-4" /> Withdraw</button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Enrollments" description="Course-wise and student-wise enrollment records." actions={<button type="button" className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Enroll students</button>} />
      <div className="card">
        <div className="border-b border-slate-100 p-4">
          <FilterPanel onChange={list.setFilter} filters={[
            { name: 'semester', label: 'Semesters', value: list.filters.semester, options: toOptions(semesters, semesterLabel) },
            { name: 'course', label: 'Courses', value: list.filters.course, options: toOptions(courses, (c) => `${c.code} - ${c.title}`) },
            { name: 'status', label: 'Statuses', value: list.filters.status, options: [{ value: 'enrolled', label: 'Enrolled' }, { value: 'withdrawn', label: 'Withdrawn' }, { value: 'completed', label: 'Completed' }] },
          ]} />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <EnrollModal open={open} onClose={() => setOpen(false)} onSaved={list.reload} semesters={semesters} courses={courses} />
      <ConfirmationDialog open={Boolean(toWithdraw)} title="Withdraw enrollment?" pending={pending} confirmLabel="Withdraw"
        message={`${toWithdraw?.student?.fullName} will be withdrawn from ${toWithdraw?.course?.code}. Attendance and results are kept.`}
        onCancel={() => setToWithdraw(null)}
        onConfirm={async () => { const r = await run(() => enrollmentService.withdraw(toWithdraw._id)); setToWithdraw(null); if (r) list.reload(); }} />
    </>
  );
}
