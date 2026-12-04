import { useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useListQuery } from '@/hooks/useListQuery.js';
import { teacherService, attendanceService } from '@/services/resources.js';
import { downloadFile, parseError } from '@/services/api.js';
import { useToast } from '@/context/ToastContext.jsx';
import { formatPercent } from '@/utils/format.js';
import AttendanceRecords from '../shared/AttendanceRecords.jsx';

export default function AttendanceHistory() {
  const [params] = useSearchParams();
  const toast = useToast();
  const courses = useFetch(() => teacherService.myCourses(), []);
  const list = useListQuery(attendanceService.list, { initialFilters: { course: params.get('course') || '', status: '', from: '', to: '' }, limit: 15 });
  const course = list.filters.course;
  const summary = useFetch(() => attendanceService.summary({ course }), [course], { enabled: Boolean(course) });

  const courseOptions = (courses.data || []).map((a) => ({ value: a.course._id, label: `${a.course.code} - ${a.course.title}` }))
    .filter((o, i, arr) => arr.findIndex((x) => x.value === o.value) === i);

  return (
    <>
      <PageHeader title="Attendance history" description="Past attendance records with audited corrections." />
      <Card bodyClassName="p-0">
        <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-4">
          <FilterPanel onChange={list.setFilter} filters={[
            { name: 'course', label: 'Courses', value: course, options: courseOptions },
            { name: 'status', label: 'Statuses', value: list.filters.status, options: [{ value: 'present', label: 'Present' }, { value: 'late', label: 'Late' }, { value: 'absent', label: 'Absent' }] },
          ]} />
          <label className="text-xs text-slate-500">From<input type="date" className="input mt-0.5" value={list.filters.from} onChange={(e) => list.setFilter('from', e.target.value)} /></label>
          <label className="text-xs text-slate-500">To<input type="date" className="input mt-0.5" value={list.filters.to} onChange={(e) => list.setFilter('to', e.target.value)} /></label>
        </div>
        <AttendanceRecords list={list} canCorrect />
      </Card>

      {course && (
        <Card className="mt-6" title="Attendance percentage by student" description={summary.data ? `${summary.data.totalSessions} sessions · threshold ${summary.data.threshold}%` : undefined} bodyClassName="p-0"
          actions={<button type="button" className="btn-secondary btn-sm" onClick={async () => { try { await downloadFile('/attendance/summary', { course }, 'attendance-summary.csv'); } catch (e) { toast.error(parseError(e).message); } }}><Download className="h-3.5 w-3.5" /> CSV</button>}>
          <DataTable loading={summary.loading} error={summary.error} rows={summary.data?.items} rowKey={(r) => r.student._id} columns={[
            { key: 'student', header: 'Student', render: (r) => <span><span className="font-medium">{r.student.fullName}</span> <span className="font-mono text-xs text-slate-500">{r.student.studentId}</span></span> },
            { key: 'present', header: 'Present' }, { key: 'late', header: 'Late' }, { key: 'absent', header: 'Absent' }, { key: 'total', header: 'Total' },
            { key: 'percentage', header: '%', render: (r) => <Badge tone={r.belowThreshold ? 'red' : 'green'}>{formatPercent(r.percentage)}</Badge> },
          ]} />
        </Card>
      )}
    </>
  );
}
