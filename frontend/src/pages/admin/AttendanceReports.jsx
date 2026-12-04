import { useState } from 'react';
import { Download } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DataTable from '@/components/DataTable.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useListQuery } from '@/hooks/useListQuery.js';
import { useSemesterOptions, useDepartmentOptions, toOptions, semesterLabel } from '@/hooks/useOptions.js';
import { reportService, attendanceService } from '@/services/resources.js';
import { downloadFile, parseError } from '@/services/api.js';
import { useToast } from '@/context/ToastContext.jsx';
import { formatPercent } from '@/utils/format.js';
import AttendanceRecords from '../shared/AttendanceRecords.jsx';

function CourseDrilldown({ course, semester, onDownload }) {
  const summary = useFetch(() => attendanceService.summary({ course: course._id, semester }), [course._id, semester]);
  const records = useListQuery(attendanceService.list, { initialFilters: { course: course._id, semester }, limit: 10 });
  const description = summary.data ? `${summary.data.totalSessions} sessions · threshold ${summary.data.threshold}%` : undefined;

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card
        title={`${course.code}: student attendance`}
        description={description}
        bodyClassName="p-0"
        actions={
          <button type="button" className="btn-secondary btn-sm" onClick={() => onDownload('/attendance/summary', { course: course._id, semester }, 'attendance-summary.csv')}>
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        }
      >
        <DataTable
          loading={summary.loading}
          error={summary.error}
          rows={summary.data?.items}
          rowKey={(r) => r.student._id}
          columns={[
            { key: 'student', header: 'Student', render: (r) => <span><span className="font-medium">{r.student.fullName}</span> <span className="font-mono text-xs text-slate-500">{r.student.studentId}</span></span> },
            { key: 'present', header: 'P' },
            { key: 'late', header: 'L' },
            { key: 'absent', header: 'A' },
            { key: 'percentage', header: '%', render: (r) => <Badge tone={r.belowThreshold ? 'red' : 'green'}>{formatPercent(r.percentage)}</Badge> },
          ]}
        />
      </Card>
      <Card title={`${course.code}: records`} description="Use the pencil to correct a record (reason required)." bodyClassName="p-0">
        <AttendanceRecords list={records} canCorrect showCourse={false} />
      </Card>
    </div>
  );
}

export default function AttendanceReports() {
  const toast = useToast();
  const { data: semesters } = useSemesterOptions();
  const { data: departments } = useDepartmentOptions();
  const [filters, setFilters] = useState({ semester: '', department: '' });
  const [course, setCourse] = useState(null);
  const report = useFetch(() => reportService.attendance(filters), [filters.semester, filters.department]);

  const download = async (url, params, name) => {
    try {
      await downloadFile(url, params, name);
    } catch (e) {
      toast.error(parseError(e).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Attendance reports"
        description="Course-wise attendance, students below the threshold and correction of records. Select a course to drill down."
        actions={<button type="button" className="btn-secondary" onClick={() => download('/reports/attendance', filters, 'attendance-report.csv')}><Download className="h-4 w-4" /> Export CSV</button>}
      />
      <Card bodyClassName="p-0">
        <div className="border-b border-slate-100 p-4">
          <FilterPanel
            onChange={(n, v) => { setFilters((f) => ({ ...f, [n]: v })); setCourse(null); }}
            filters={[
              { name: 'semester', label: 'Semesters', value: filters.semester, options: toOptions(semesters, semesterLabel) },
              { name: 'department', label: 'Departments', value: filters.department, options: toOptions(departments, 'code') },
            ]}
          />
        </div>
        <DataTable
          rowKey="courseId"
          loading={report.loading}
          error={report.error}
          onRetry={report.reload}
          rows={report.data}
          onRowClick={(r) => setCourse({ ...r, _id: r.courseId })}
          columns={[
            { key: 'code', header: 'Course', render: (r) => <span><span className="font-semibold">{r.code}</span> {r.title}</span> },
            { key: 'department', header: 'Dept' },
            { key: 'sessions', header: 'Sessions' },
            { key: 'students', header: 'Students' },
            { key: 'present', header: 'Present' },
            { key: 'late', header: 'Late' },
            { key: 'absent', header: 'Absent' },
            { key: 'averagePercent', header: 'Average', render: (r) => <Badge tone={r.averagePercent >= 75 ? 'green' : 'red'}>{formatPercent(r.averagePercent)}</Badge> },
            { key: 'belowThreshold', header: 'Below threshold', render: (r) => (r.belowThreshold ? <Badge tone="red">{r.belowThreshold}</Badge> : <Badge tone="green">0</Badge>) },
          ]}
        />
      </Card>
      {course && <CourseDrilldown key={course._id + filters.semester} course={course} semester={filters.semester} onDownload={download} />}
    </>
  );
}
