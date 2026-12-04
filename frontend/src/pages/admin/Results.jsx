import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Pencil, Check, X } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Pagination from '@/components/Pagination.jsx';
import Modal from '@/components/Modal.jsx';
import FormInput from '@/components/FormInput.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { useCourseOptions, toOptions } from '@/hooks/useOptions.js';
import { examService, resultService } from '@/services/resources.js';
import { downloadFile, parseError } from '@/services/api.js';
import { useToast } from '@/context/ToastContext.jsx';
import { formatPercent } from '@/utils/format.js';

export function CorrectionModal({ result, onClose, onSaved, isAdmin }) {
  const { run, pending } = useAction();
  const [newMarks, setNewMarks] = useState('');
  const [reason, setReason] = useState('');
  const total = result?.examination?.totalMarks;
  const invalid = newMarks === '' || Number(newMarks) < 0 || Number(newMarks) > total || reason.trim().length < 5;
  const submit = async () => {
    const r = await run(() => resultService.requestCorrection(result._id, { newMarks: Number(newMarks), reason }));
    if (r) { onSaved(); onClose(); setNewMarks(''); setReason(''); }
  };
  return (
    <Modal open={Boolean(result)} onClose={onClose} title={isAdmin ? 'Correct published result' : 'Request result correction'}
      footer={<><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="button" className="btn-primary" disabled={invalid || pending} onClick={submit}>{isAdmin ? 'Apply correction' : 'Submit request'}</button></>}>
      {result && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">{result.student?.fullName} · {result.examination?.title} · current marks <span className="font-semibold">{result.marksObtained}/{total}</span></p>
          <FormInput label={`New marks (0–${total})`} type="number" min={0} max={total} value={newMarks} onChange={(e) => setNewMarks(e.target.value)}
            error={newMarks !== '' && (Number(newMarks) < 0 || Number(newMarks) > total) ? `Must be between 0 and ${total}` : undefined} />
          <FormInput as="textarea" label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} hint="At least 5 characters. Recorded in the audit trail." />
          {!isAdmin && <p className="text-xs text-slate-500">The change takes effect after an administrator approves it.</p>}
        </div>
      )}
    </Modal>
  );
}

export default function Results() {
  const [params] = useSearchParams();
  const toast = useToast();
  const { data: courses } = useCourseOptions();
  const exams = useFetch(() => examService.list({ limit: 100 }), []);
  const list = useListQuery(resultService.list, { initialFilters: { examination: params.get('examination') || '', course: '', pendingCorrections: '' }, limit: 20 });
  const { run } = useAction();
  const [correcting, setCorrecting] = useState(null);

  const review = async (r, decision) => {
    const pendingC = r.corrections.find((c) => c.status === 'pending');
    if (await run(() => resultService.reviewCorrection(r._id, pendingC._id, { decision }))) list.reload();
  };

  const exportCsv = async () => {
    try { await downloadFile('/results', list.filters, 'results.csv'); } catch (e) { toast.error(parseError(e).message); }
  };

  const columns = [
    { key: 'student', header: 'Student', render: (r) => <div><p className="font-medium">{r.student?.fullName}</p><p className="font-mono text-xs text-slate-500">{r.student?.studentId}</p></div> },
    { key: 'exam', header: 'Examination', render: (r) => <span><span className="font-semibold">{r.course?.code}</span> · {r.examination?.title}</span> },
    { key: 'marks', header: 'Marks', render: (r) => (r.isAbsent ? <Badge tone="amber">Absent</Badge> : `${r.marksObtained}/${r.examination?.totalMarks}`) },
    { key: 'percentage', header: '%', render: (r) => formatPercent(r.percentage) },
    { key: 'grade', header: 'Grade', render: (r) => <span className="font-semibold">{r.grade}</span> },
    { key: 'pass', header: 'Result', render: (r) => <StatusBadge status={r.isPass ? 'pass' : 'fail'} /> },
    { key: 'pub', header: 'Published', render: (r) => (r.isPublished ? <Badge tone="green">Yes</Badge> : <Badge>No</Badge>) },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (r) => {
      const pendingC = r.corrections?.find((c) => c.status === 'pending');
      if (pendingC) return (
        <div className="flex items-center justify-end gap-1">
          <span className="mr-1 text-xs text-amber-700" title={pendingC.reason}>Request: {pendingC.newMarks}</span>
          <button type="button" className="btn-ghost btn-sm text-green-700" onClick={() => review(r, 'approved')} aria-label="Approve correction"><Check className="h-4 w-4" /></button>
          <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => review(r, 'rejected')} aria-label="Reject correction"><X className="h-4 w-4" /></button>
        </div>
      );
      return r.isPublished && <button type="button" className="btn-ghost btn-sm" onClick={() => setCorrecting(r)} aria-label="Correct result"><Pencil className="h-4 w-4" /></button>;
    } },
  ];

  return (
    <>
      <PageHeader title="Results" description="Examination results, grades and the correction workflow for published results."
        actions={<button type="button" className="btn-secondary" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</button>} />
      <div className="card">
        <div className="border-b border-slate-100 p-4">
          <FilterPanel onChange={list.setFilter} filters={[
            { name: 'examination', label: 'Examinations', value: list.filters.examination, options: toOptions(exams.data, (e) => `${e.course?.code} - ${e.title}`) },
            { name: 'course', label: 'Courses', value: list.filters.course, options: toOptions(courses, 'code') },
            { name: 'pendingCorrections', label: 'Corrections', allLabel: 'All results', value: list.filters.pendingCorrections, options: [{ value: 'true', label: 'Pending corrections' }] },
          ]} />
        </div>
        <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} footer={<Pagination meta={list.meta} onPageChange={list.setPage} />} />
      </div>
      <CorrectionModal result={correcting} isAdmin onClose={() => setCorrecting(null)} onSaved={list.reload} />
    </>
  );
}
