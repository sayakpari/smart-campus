import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save, Pencil } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { examService } from '@/services/resources.js';
import { formatDate } from '@/utils/format.js';
import { CorrectionModal } from '../admin/Results.jsx';

export default function EnterMarks() {
  const [params, setParams] = useSearchParams();
  const examId = params.get('exam') || '';
  const exams = useFetch(() => examService.list({ limit: 100, status: undefined }), []);
  const sheet = useFetch(() => examService.marksSheet(examId), [examId], { enabled: Boolean(examId) });
  const { run, pending } = useAction();
  const [rows, setRows] = useState({});
  const [correcting, setCorrecting] = useState(null);

  useEffect(() => {
    if (!sheet.data) return;
    setRows(Object.fromEntries(sheet.data.students.map((s) => [s._id, {
      marksObtained: s.result ? String(s.result.marksObtained) : '', isAbsent: s.result?.isAbsent || false, remarks: s.result?.remarks || '',
    }])));
  }, [sheet.data]);

  const exam = sheet.data?.exam;
  // Marks are only accepted on or after the exam day (the API enforces the same rule, by UTC day).
  const notYet = Boolean(exam) && new Date(exam.examDate).toISOString().slice(0, 10) > new Date().toISOString().slice(0, 10);
  const locked = exam?.isPublished || exam?.status === 'cancelled' || notYet;
  const errors = useMemo(() => {
    if (!exam) return {};
    const e = {};
    Object.entries(rows).forEach(([id, r]) => {
      if (r.isAbsent || r.marksObtained === '') return;
      const m = Number(r.marksObtained);
      if (Number.isNaN(m) || m < 0) e[id] = 'Cannot be negative';
      else if (m > exam.totalMarks) e[id] = `Max ${exam.totalMarks}`;
    });
    return e;
  }, [rows, exam]);

  const update = (id, patch) => setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  const filled = Object.entries(rows).filter(([, r]) => r.isAbsent || r.marksObtained !== '');

  const save = async () => {
    const marks = filled.map(([student, r]) => ({ student, marksObtained: r.isAbsent ? 0 : Number(r.marksObtained), isAbsent: r.isAbsent, remarks: r.remarks }));
    if (await run(() => examService.enterMarks(examId, marks))) sheet.reload();
  };

  return (
    <>
      <PageHeader title="Enter marks" description="Record marks for your examinations. Results stay hidden from students until an administrator publishes them." />
      <Card className="mb-6">
        <SelectInput label="Examination" value={examId} onChange={(e) => setParams(e.target.value ? { exam: e.target.value } : {})}
          placeholder={exams.loading ? 'Loading...' : 'Select an examination'}
          options={(exams.data || []).map((e) => ({ value: e._id, label: `${e.course?.code} - ${e.title} (${formatDate(e.examDate)})${e.isPublished ? ' • published' : ''}` }))} />
      </Card>
      {!examId && <div className="card"><EmptyState title="Select an examination" message="Choose an examination above to load the marks sheet." /></div>}
      {examId && sheet.error && <ErrorState message={sheet.error.message} onRetry={sheet.reload} />}
      {examId && sheet.loading && <LoadingSpinner />}
      {exam && !sheet.loading && (
        <Card
          title={`${exam.course?.code} · ${exam.title}`}
          description={`Total ${exam.totalMarks} · Pass ${exam.passingMarks} · ${formatDate(exam.examDate)}`}
          actions={<div className="flex gap-1"><StatusBadge status={exam.status} />{exam.isPublished && <Badge tone="green">Published</Badge>}</div>}
          bodyClassName="p-0"
        >
          {locked && <p className="border-b border-amber-100 bg-amber-50 px-5 py-2 text-sm text-amber-800">{exam.isPublished ? 'Results are published. Use “Request correction” to change a mark; an administrator must approve it.' : notYet ? 'This examination has not taken place yet. Marks can be entered from the exam date.' : 'This examination is cancelled.'}</p>}
          {!sheet.data.students.length ? <EmptyState title="No enrolled students" /> : (
            <div className="relative overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50"><tr><th className="th">Student</th><th className="th">Marks</th><th className="th">Absent</th><th className="th">Remarks</th><th className="th">Grade</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {sheet.data.students.map((s) => {
                    const r = rows[s._id] || {};
                    return (
                      <tr key={s._id}>
                        <td className="td"><p className="font-medium">{s.fullName}</p><p className="font-mono text-xs text-slate-500">{s.studentId}</p></td>
                        <td className="td w-36">
                          <input type="number" min={0} max={exam.totalMarks} step="0.5" className={`input ${errors[s._id] ? 'input-error' : ''}`} disabled={locked || r.isAbsent}
                            value={r.isAbsent ? '' : r.marksObtained ?? ''} onChange={(e) => update(s._id, { marksObtained: e.target.value })} aria-label={`Marks for ${s.fullName}`} />
                          {errors[s._id] && <p className="mt-1 text-xs text-red-600">{errors[s._id]}</p>}
                        </td>
                        <td className="td"><input type="checkbox" className="h-4 w-4 rounded border-slate-300" disabled={locked} checked={Boolean(r.isAbsent)} onChange={(e) => update(s._id, { isAbsent: e.target.checked })} aria-label={`${s.fullName} absent`} /></td>
                        <td className="td"><input className="input" disabled={locked} value={r.remarks ?? ''} maxLength={300} onChange={(e) => update(s._id, { remarks: e.target.value })} aria-label={`Remarks for ${s.fullName}`} /></td>
                        <td className="td whitespace-nowrap">
                          {s.result ? <span className="font-semibold">{s.result.grade} <StatusBadge status={s.result.isPass ? 'pass' : 'fail'} /></span> : <span className="text-slate-400">—</span>}
                          {exam.isPublished && s.result && (
                            <button type="button" className="btn-ghost btn-sm ml-1" onClick={() => setCorrecting({ ...s.result, student: s, examination: exam })} aria-label="Request correction"><Pencil className="h-3.5 w-3.5" /> Request correction</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!locked && sheet.data.students.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
              <p className="text-sm text-slate-500">{filled.length} of {sheet.data.students.length} entered</p>
              <button type="button" className="btn-primary" disabled={pending || !filled.length || Object.keys(errors).length > 0} onClick={save}><Save className="h-4 w-4" /> Save marks</button>
            </div>
          )}
        </Card>
      )}
      <CorrectionModal result={correcting} onClose={() => setCorrecting(null)} onSaved={sheet.reload} />
    </>
  );
}
