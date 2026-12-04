import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Eye, Pencil, Archive, ArchiveRestore, UserCheck, UserX } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import SearchBar from '@/components/SearchBar.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import ConfirmationDialog from '@/components/ConfirmationDialog.jsx';
import Badge from '@/components/Badge.jsx';
import EmptyState from '@/components/EmptyState.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useAction } from '@/hooks/useAction.js';
import { useDepartmentOptions, toOptions } from '@/hooks/useOptions.js';
import { studentService } from '@/services/resources.js';

const SEMESTERS = Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` }));

export default function Students() {
  const navigate = useNavigate();
  const list = useListQuery(studentService.list, { initialFilters: { department: '', semester: '', archived: 'false', isActive: '' } });
  const { data: departments } = useDepartmentOptions();
  const { run, pending } = useAction();
  const [confirm, setConfirm] = useState(null);

  const actions = {
    archive: { title: 'Archive student?', message: 'The student will lose access and active enrollments will be withdrawn. You can restore them later.', label: 'Archive', fn: (s) => studentService.archive(s._id) },
    restore: { title: 'Restore student?', message: 'The student account will be reactivated.', label: 'Restore', tone: 'primary', fn: (s) => studentService.restore(s._id) },
    deactivate: { title: 'Deactivate account?', message: 'The student will be signed out and unable to log in.', label: 'Deactivate', fn: (s) => studentService.setStatus(s._id, false) },
    activate: { title: 'Activate account?', message: 'The student will be able to log in again.', label: 'Activate', tone: 'primary', fn: (s) => studentService.setStatus(s._id, true) },
  };

  const doConfirm = async () => {
    const res = await run(() => actions[confirm.type].fn(confirm.student));
    setConfirm(null);
    if (res) list.reload();
  };

  const archived = list.filters.archived === 'true';
  const columns = [
    { key: 'studentId', header: 'Student ID', render: (s) => <span className="font-mono text-xs font-medium text-slate-700">{s.studentId}</span> },
    { key: 'fullName', header: 'Name', render: (s) => (
      <div><p className="font-medium text-slate-800">{s.fullName}</p><p className="text-xs text-slate-500">{s.user?.email}</p></div>
    ) },
    { key: 'department', header: 'Department', render: (s) => s.department?.code || '—' },
    { key: 'semester', header: 'Sem', render: (s) => s.semester },
    { key: 'status', header: 'Status', render: (s) => (s.isArchived ? <Badge>Archived</Badge> : s.user?.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>) },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (s) => (
      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <Link to={`/admin/students/${s._id}`} className="btn-ghost btn-sm" aria-label={`View ${s.fullName}`}><Eye className="h-4 w-4" /></Link>
        {!s.isArchived && <Link to={`/admin/students/${s._id}/edit`} className="btn-ghost btn-sm" aria-label={`Edit ${s.fullName}`}><Pencil className="h-4 w-4" /></Link>}
        {!s.isArchived && (s.user?.isActive
          ? <button type="button" className="btn-ghost btn-sm text-amber-700" onClick={() => setConfirm({ type: 'deactivate', student: s })} aria-label="Deactivate"><UserX className="h-4 w-4" /></button>
          : <button type="button" className="btn-ghost btn-sm text-green-700" onClick={() => setConfirm({ type: 'activate', student: s })} aria-label="Activate"><UserCheck className="h-4 w-4" /></button>)}
        {s.isArchived
          ? <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirm({ type: 'restore', student: s })} aria-label="Restore"><ArchiveRestore className="h-4 w-4" /></button>
          : <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setConfirm({ type: 'archive', student: s })} aria-label="Archive"><Archive className="h-4 w-4" /></button>}
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Students" description="Manage student records and accounts." actions={<Link to="/admin/students/new" className="btn-primary"><Plus className="h-4 w-4" /> Add student</Link>} />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by name or student ID" className="lg:w-80" />
          <FilterPanel
            onChange={list.setFilter}
            filters={[
              { name: 'department', label: 'Departments', value: list.filters.department, options: toOptions(departments, (d) => `${d.code} - ${d.name}`) },
              { name: 'semester', label: 'Semesters', value: list.filters.semester, options: SEMESTERS },
              { name: 'isActive', label: 'Account status', allLabel: 'Any status', value: list.filters.isActive, options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] },
              { name: 'archived', label: 'Records', allLabel: 'Current', value: archived ? 'true' : '', options: [{ value: 'true', label: 'Archived' }] },
            ]}
          />
        </div>
        <DataTable
          columns={columns}
          rows={list.data}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          onRowClick={(s) => navigate(`/admin/students/${s._id}`)}
          empty={<EmptyState title={archived ? 'No archived students' : 'No students found'} message="Try a different search or add a new student." />}
          footer={<Pagination meta={list.meta} onPageChange={list.setPage} />}
        />
      </div>
      <ConfirmationDialog
        open={Boolean(confirm)}
        title={confirm && actions[confirm.type].title}
        message={confirm && `${confirm.student.fullName}: ${actions[confirm.type].message}`}
        confirmLabel={confirm && actions[confirm.type].label}
        tone={confirm && actions[confirm.type].tone}
        pending={pending}
        onConfirm={doConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
