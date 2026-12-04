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
import { useListQuery } from '@/hooks/useListQuery.js';
import { useAction } from '@/hooks/useAction.js';
import { useDepartmentOptions, toOptions } from '@/hooks/useOptions.js';
import { teacherService } from '@/services/resources.js';

const ACTIONS = {
  archive: { title: 'Archive teacher?', message: 'The teacher will lose access and be removed as department head.', label: 'Archive', fn: (t) => teacherService.archive(t._id) },
  restore: { title: 'Restore teacher?', message: 'The account will be reactivated.', label: 'Restore', tone: 'primary', fn: (t) => teacherService.restore(t._id) },
  deactivate: { title: 'Deactivate account?', message: 'The teacher will be signed out and unable to log in.', label: 'Deactivate', fn: (t) => teacherService.setStatus(t._id, false) },
  activate: { title: 'Activate account?', message: 'The teacher will be able to log in again.', label: 'Activate', tone: 'primary', fn: (t) => teacherService.setStatus(t._id, true) },
};

export default function Teachers() {
  const navigate = useNavigate();
  const list = useListQuery(teacherService.list, { initialFilters: { department: '', archived: '', isActive: '' } });
  const { data: departments } = useDepartmentOptions();
  const { run, pending } = useAction();
  const [confirm, setConfirm] = useState(null);

  const doConfirm = async () => {
    const res = await run(() => ACTIONS[confirm.type].fn(confirm.teacher));
    setConfirm(null);
    if (res) list.reload();
  };

  const columns = [
    { key: 'employeeId', header: 'Employee ID', render: (t) => <span className="font-mono text-xs font-medium">{t.employeeId}</span> },
    { key: 'fullName', header: 'Name', render: (t) => <div><p className="font-medium text-slate-800">{t.fullName}</p><p className="text-xs text-slate-500">{t.user?.email}</p></div> },
    { key: 'designation', header: 'Designation' },
    { key: 'department', header: 'Department', render: (t) => t.department?.code },
    { key: 'status', header: 'Status', render: (t) => (t.isArchived ? <Badge>Archived</Badge> : t.user?.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>) },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (t) => (
      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <Link to={`/admin/teachers/${t._id}`} className="btn-ghost btn-sm" aria-label={`View ${t.fullName}`}><Eye className="h-4 w-4" /></Link>
        {!t.isArchived && <Link to={`/admin/teachers/${t._id}/edit`} className="btn-ghost btn-sm" aria-label={`Edit ${t.fullName}`}><Pencil className="h-4 w-4" /></Link>}
        {!t.isArchived && (t.user?.isActive
          ? <button type="button" className="btn-ghost btn-sm text-amber-700" onClick={() => setConfirm({ type: 'deactivate', teacher: t })} aria-label="Deactivate"><UserX className="h-4 w-4" /></button>
          : <button type="button" className="btn-ghost btn-sm text-green-700" onClick={() => setConfirm({ type: 'activate', teacher: t })} aria-label="Activate"><UserCheck className="h-4 w-4" /></button>)}
        {t.isArchived
          ? <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirm({ type: 'restore', teacher: t })} aria-label="Restore"><ArchiveRestore className="h-4 w-4" /></button>
          : <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setConfirm({ type: 'archive', teacher: t })} aria-label="Archive"><Archive className="h-4 w-4" /></button>}
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Teachers" description="Manage faculty records, departments and accounts." actions={<Link to="/admin/teachers/new" className="btn-primary"><Plus className="h-4 w-4" /> Add teacher</Link>} />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchBar value={list.search} onChange={list.setSearch} placeholder="Search by name or employee ID" className="lg:w-80" />
          <FilterPanel
            onChange={list.setFilter}
            filters={[
              { name: 'department', label: 'Departments', value: list.filters.department, options: toOptions(departments, (d) => `${d.code} - ${d.name}`) },
              { name: 'isActive', label: 'Account status', allLabel: 'Any status', value: list.filters.isActive, options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] },
              { name: 'archived', label: 'Records', allLabel: 'Current', value: list.filters.archived, options: [{ value: 'true', label: 'Archived' }] },
            ]}
          />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload}
          onRowClick={(t) => navigate(`/admin/teachers/${t._id}`)} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <ConfirmationDialog
        open={Boolean(confirm)}
        title={confirm && ACTIONS[confirm.type].title}
        message={confirm && `${confirm.teacher.fullName}: ${ACTIONS[confirm.type].message}`}
        confirmLabel={confirm && ACTIONS[confirm.type].label}
        tone={confirm && ACTIONS[confirm.type].tone}
        pending={pending}
        onConfirm={doConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
