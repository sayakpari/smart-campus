import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import FormInput from '@/components/FormInput.jsx';
import DataTable from '@/components/DataTable.jsx';
import Pagination from '@/components/Pagination.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useAction } from '@/hooks/useAction.js';
import { settingsService } from '@/services/resources.js';
import { formatDateTime } from '@/utils/format.js';
import ChangePasswordCard from '../shared/ChangePasswordCard.jsx';

function validateScale(scale) {
  if (scale.length < 2) return 'At least two grades are required';
  if (!scale.some((g) => Number(g.minPercent) === 0)) return 'One grade must start at 0%';
  if (new Set(scale.map((g) => Number(g.minPercent))).size !== scale.length) return 'Minimum percentages must be unique';
  if (new Set(scale.map((g) => g.grade.trim())).size !== scale.length) return 'Grade names must be unique';
  if (scale.some((g) => !g.grade.trim() || g.minPercent === '' || g.gradePoint === '')) return 'All fields are required';
  if (scale.some((g) => Number(g.minPercent) < 0 || Number(g.minPercent) > 100 || Number(g.gradePoint) < 0 || Number(g.gradePoint) > 10)) return 'Percent must be 0-100 and grade point 0-10';
  return null;
}

export default function Settings() {
  const { data, loading, error, reload } = useFetch(() => settingsService.get(), []);
  const audit = useListQuery(settingsService.audit, { limit: 10 });
  const { run, pending } = useAction();
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (data) setForm({
      institutionName: data.institutionName, lateCountsAsPresent: data.lateCountsAsPresent, minAttendancePercent: data.minAttendancePercent,
      gradeScale: data.gradeScale.map((g) => ({ ...g })),
    });
  }, [data]);

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !form) return <LoadingSpinner />;

  const scaleError = validateScale(form.gradeScale);
  const setGrade = (i, k, v) => setForm((f) => ({ ...f, gradeScale: f.gradeScale.map((g, idx) => (idx === i ? { ...g, [k]: v } : g)) }));

  const save = async () => {
    const payload = {
      institutionName: form.institutionName.trim(),
      lateCountsAsPresent: form.lateCountsAsPresent,
      minAttendancePercent: Number(form.minAttendancePercent),
      gradeScale: form.gradeScale.map((g) => ({ grade: g.grade.trim(), minPercent: Number(g.minPercent), gradePoint: Number(g.gradePoint) })),
    };
    if (await run(() => settingsService.update(payload))) { reload(); audit.reload(); }
  };

  return (
    <>
      <PageHeader title="Settings" description="Institution configuration, grading rules and your account." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="General & attendance">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormInput label="Institution name" className="sm:col-span-2" value={form.institutionName} onChange={(e) => setForm({ ...form, institutionName: e.target.value })} />
              <FormInput label="Minimum attendance %" type="number" min={0} max={100} value={form.minAttendancePercent} onChange={(e) => setForm({ ...form, minAttendancePercent: e.target.value })} hint="Students below this are flagged in reports." />
              <label className="flex items-center gap-2 self-center text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={form.lateCountsAsPresent} onChange={(e) => setForm({ ...form, lateCountsAsPresent: e.target.checked })} />
                Count “late” as attended in attendance %
              </label>
            </div>
          </Card>
          <Card title="Grade scale" description="Applied when marks are entered. The highest band whose minimum is met is used; failing marks always receive the lowest grade."
            actions={<button type="button" className="btn-secondary btn-sm" onClick={() => setForm((f) => ({ ...f, gradeScale: [...f.gradeScale, { grade: '', minPercent: '', gradePoint: '' }] }))}><Plus className="h-3.5 w-3.5" /> Add grade</button>}>
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 text-xs font-semibold uppercase text-slate-500"><span>Grade</span><span>Min %</span><span>Grade point</span><span className="w-8" /></div>
              {form.gradeScale.map((g, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
                  <input className="input" value={g.grade} maxLength={4} onChange={(e) => setGrade(i, 'grade', e.target.value)} aria-label="Grade" />
                  <input className="input" type="number" value={g.minPercent} onChange={(e) => setGrade(i, 'minPercent', e.target.value)} aria-label="Minimum percent" />
                  <input className="input" type="number" step="0.5" value={g.gradePoint} onChange={(e) => setGrade(i, 'gradePoint', e.target.value)} aria-label="Grade point" />
                  <button type="button" className="btn-ghost btn-sm text-red-600" onClick={() => setForm((f) => ({ ...f, gradeScale: f.gradeScale.filter((_, idx) => idx !== i) }))} aria-label="Remove grade"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {scaleError && <p className="text-sm text-red-600">{scaleError}</p>}
            </div>
          </Card>
          <div className="flex justify-end">
            <button type="button" className="btn-primary" disabled={pending || Boolean(scaleError)} onClick={save}><Save className="h-4 w-4" /> Save settings</button>
          </div>
          <Card title="Audit log" description="Recent administrative actions" bodyClassName="p-0">
            <DataTable loading={audit.loading} error={audit.error} rows={audit.data} footer={<Pagination meta={audit.meta} onPageChange={audit.setPage} />} columns={[
              { key: 'createdAt', header: 'When', render: (a) => formatDateTime(a.createdAt) },
              { key: 'actor', header: 'By', render: (a) => a.actor?.name || '—' },
              { key: 'action', header: 'Action', render: (a) => <span className="font-mono text-xs">{a.action}</span> },
              { key: 'entity', header: 'Entity' },
            ]} />
          </Card>
        </div>
        <div><ChangePasswordCard /></div>
      </div>
    </>
  );
}
