import { useState } from 'react';
import { Pencil, History } from 'lucide-react';
import DataTable from '@/components/DataTable.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import FormInput from '@/components/FormInput.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import { StatusBadge } from '@/components/Badge.jsx';
import { useAction } from '@/hooks/useAction.js';
import { attendanceService } from '@/services/resources.js';
import { formatDate, formatDateTime } from '@/utils/format.js';

const STATUSES = [{ value: 'present', label: 'Present' }, { value: 'late', label: 'Late' }, { value: 'absent', label: 'Absent' }];

/** Attendance record table with audited correction support (admin / assigned teacher). */
export default function AttendanceRecords({ list, canCorrect, showStudent = true, showCourse = true }) {
  const { run, pending } = useAction();
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState(null);
  const [status, setStatus] = useState('');
  const [reason, setReason] = useState('');

  const submit = async () => {
    const r = await run(() => attendanceService.correct(editing._id, { status, reason }));
    if (r) { setEditing(null); list.reload(); }
  };

  const columns = [
    { key: 'date', header: 'Date', render: (a) => formatDate(a.date) },
    ...(showStudent ? [{ key: 'student', header: 'Student', render: (a) => <span><span className="font-medium">{a.student?.fullName}</span> <span className="font-mono text-xs text-slate-500">{a.student?.studentId}</span></span> }] : []),
    ...(showCourse ? [{ key: 'course', header: 'Course', render: (a) => a.course?.code }] : []),
    { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
    { key: 'remarks', header: 'Remarks', render: (a) => a.remarks || '—' },
    { key: 'teacher', header: 'Marked by', render: (a) => a.teacher?.fullName },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (a) => (
      <div className="flex justify-end gap-1">
        {a.corrections?.length > 0 && <button type="button" className="btn-ghost btn-sm" onClick={() => setHistory(a)} aria-label="Correction history"><History className="h-4 w-4" /> {a.corrections.length}</button>}
        {canCorrect && <button type="button" className="btn-ghost btn-sm" onClick={() => { setEditing(a); setStatus(a.status); setReason(''); }} aria-label="Correct attendance"><Pencil className="h-4 w-4" /></button>}
      </div>
    ) },
  ];

  return (
    <>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Correct attendance"
        footer={<><button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn-primary" disabled={pending || status === editing?.status || reason.trim().length < 3} onClick={submit}>Save correction</button></>}>
        {editing && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{editing.student?.fullName} · {editing.course?.code} · {formatDate(editing.date)}</p>
            <SelectInput label="New status" placeholder={null} options={STATUSES} value={status} onChange={(e) => setStatus(e.target.value)} />
            <FormInput as="textarea" label="Reason for correction" value={reason} onChange={(e) => setReason(e.target.value)} hint="Required. Stored in the audit trail." />
          </div>
        )}
      </Modal>
      <Modal open={Boolean(history)} onClose={() => setHistory(null)} title="Correction history">
        <ul className="space-y-3">
          {history?.corrections.map((c, i) => (
            <li key={i} className="rounded-lg border border-slate-200 p-3 text-sm">
              <p><StatusBadge status={c.previousStatus} /> → <StatusBadge status={c.newStatus} /></p>
              <p className="mt-1 text-slate-600">{c.reason}</p>
              <p className="mt-1 text-xs text-slate-400">{c.correctedBy?.name} ({c.correctedBy?.role}) · {formatDateTime(c.correctedAt)}</p>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
