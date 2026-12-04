import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Save, CheckCheck } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import SelectInput from '@/components/SelectInput.jsx';
import FormInput from '@/components/FormInput.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useAction } from '@/hooks/useAction.js';
import { teacherService, attendanceService } from '@/services/resources.js';
import { todayInput } from '@/utils/format.js';

const STATUSES = [
  { value: 'present', label: 'Present', cls: 'peer-checked:bg-green-600 peer-checked:text-white peer-checked:border-green-600' },
  { value: 'late', label: 'Late', cls: 'peer-checked:bg-amber-500 peer-checked:text-white peer-checked:border-amber-500' },
  { value: 'absent', label: 'Absent', cls: 'peer-checked:bg-red-600 peer-checked:text-white peer-checked:border-red-600' },
];

export default function MarkAttendance() {
  const [params, setParams] = useSearchParams();
  const assignments = useFetch(() => teacherService.myCourses(), []);
  const [date, setDate] = useState(todayInput());
  const [records, setRecords] = useState({});
  const { run, pending } = useAction();

  // Selection is "courseId:semesterId" so the same course in different semesters is distinct.
  const selection = params.get('course') ? `${params.get('course')}:${params.get('semester') || ''}` : '';
  const current = useMemo(() => {
    if (!assignments.data || !selection) return null;
    const [c, s] = selection.split(':');
    return assignments.data.find((a) => a.course._id === c && (!s || a.semester._id === s)) || null;
  }, [assignments.data, selection]);

  const sheet = useFetch(
    () => attendanceService.sheet({ course: current.course._id, semester: current.semester._id, date }),
    [current?._id, date],
    { enabled: Boolean(current && date) },
  );

  useEffect(() => {
    if (sheet.data) setRecords(Object.fromEntries(sheet.data.students.map((s) => [s._id, { status: s.status || 'present', remarks: s.remarks || '' }])));
  }, [sheet.data]);

  const setAll = (status) => setRecords((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { ...v, status }])));
  const counts = Object.values(records).reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  const future = date > todayInput();

  const submit = async () => {
    const payload = {
      course: current.course._id, semester: current.semester._id, date,
      records: Object.entries(records).map(([student, r]) => ({ student, status: r.status, remarks: r.remarks })),
    };
    if (await run(() => attendanceService.mark(payload))) sheet.reload();
  };

  return (
    <>
      <PageHeader title="Mark attendance" description="Record daily attendance for your assigned courses." actions={<Link to="/teacher/attendance/history" className="btn-secondary">View history</Link>} />
      <Card className="mb-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectInput label="Course" value={selection}
            placeholder={assignments.loading ? 'Loading...' : 'Select a course'}
            onChange={(e) => { const [c, s] = e.target.value.split(':'); setParams(c ? { course: c, semester: s } : {}); }}
            options={(assignments.data || []).map((a) => ({ value: `${a.course._id}:${a.semester._id}`, label: `${a.course.code} - ${a.course.title} (${a.semester.name} ${a.semester.academicYear})` }))} />
          <FormInput label="Date" type="date" max={todayInput()} value={date} onChange={(e) => setDate(e.target.value)} error={future ? 'Attendance cannot be recorded for a future date' : undefined} />
        </div>
      </Card>

      {!current && <div className="card"><EmptyState title="Select a course" message="Choose one of your assigned courses to load the class roster." /></div>}
      {current && sheet.error && <ErrorState message={sheet.error.message} onRetry={sheet.reload} />}
      {current && sheet.loading && <LoadingSpinner />}
      {current && sheet.data && !sheet.loading && (
        <Card
          title={`${current.course.code} · ${sheet.data.students.length} students`}
          description={sheet.data.alreadyMarked ? 'Attendance already recorded for this date.' : `Present ${counts.present || 0} · Late ${counts.late || 0} · Absent ${counts.absent || 0}`}
          actions={!sheet.data.alreadyMarked && sheet.data.students.length > 0 && (
            <div className="flex gap-1">
              <button type="button" className="btn-secondary btn-sm" onClick={() => setAll('present')}><CheckCheck className="h-3.5 w-3.5" /> All present</button>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setAll('absent')}>All absent</button>
            </div>
          )}
          bodyClassName="p-0"
        >
          {sheet.data.alreadyMarked && (
            <p className="border-b border-primary-100 bg-primary-50 px-5 py-2 text-sm text-primary-800">
              Records for this date are locked. To change a record, use <Link to={`/teacher/attendance/history?course=${current.course._id}`} className="font-medium underline">Attendance History</Link> (corrections are audited).
            </p>
          )}
          {!sheet.data.students.length ? <EmptyState title="No enrolled students" /> : (
            <ul className="divide-y divide-slate-100">
              {sheet.data.students.map((s) => {
                const r = records[s._id] || {};
                return (
                  <li key={s._id} className="flex flex-col gap-2 px-5 py-3 md:flex-row md:items-center">
                    <div className="md:w-64"><p className="font-medium">{s.fullName}</p><p className="font-mono text-xs text-slate-500">{s.studentId}</p></div>
                    {sheet.data.alreadyMarked ? <StatusBadge status={s.status} /> : (
                      <>
                        <fieldset className="flex gap-1.5" aria-label={`Attendance for ${s.fullName}`}>
                          {STATUSES.map((st) => (
                            <label key={st.value} className="cursor-pointer">
                              <input type="radio" className="peer sr-only" name={`att-${s._id}`} value={st.value} checked={r.status === st.value}
                                onChange={() => setRecords((x) => ({ ...x, [s._id]: { ...x[s._id], status: st.value } }))} />
                              <span className={`inline-block rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-300 ${st.cls}`}>{st.label}</span>
                            </label>
                          ))}
                        </fieldset>
                        <input className="input md:ml-auto md:w-64" placeholder="Remarks (optional)" maxLength={300} value={r.remarks || ''}
                          onChange={(e) => setRecords((x) => ({ ...x, [s._id]: { ...x[s._id], remarks: e.target.value } }))} aria-label={`Remarks for ${s.fullName}`} />
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!sheet.data.alreadyMarked && sheet.data.students.length > 0 && (
            <div className="flex justify-end border-t border-slate-100 px-5 py-3">
              <button type="button" className="btn-primary" disabled={pending || future} onClick={submit}><Save className="h-4 w-4" /> Submit attendance</button>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
