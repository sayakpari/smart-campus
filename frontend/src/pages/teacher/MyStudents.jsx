import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DataTable from '@/components/DataTable.jsx';
import SearchBar from '@/components/SearchBar.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Modal from '@/components/Modal.jsx';
import LoadingSpinner from '@/components/LoadingSpinner.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useDebounce } from '@/hooks/useDebounce.js';
import { teacherService, attendanceService, resultService } from '@/services/resources.js';
import { formatPercent } from '@/utils/format.js';

function PerformanceModal({ student, onClose }) {
  const att = useFetch(() => attendanceService.studentSummary(student._id), [student?._id], { enabled: Boolean(student) });
  const res = useFetch(() => resultService.list({ student: student._id, limit: 50 }), [student?._id], { enabled: Boolean(student) });
  return (
    <Modal open={Boolean(student)} onClose={onClose} title={`${student?.fullName} · performance`} size="lg">
      {att.loading || res.loading ? <LoadingSpinner /> : (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold">Attendance in your courses</h3>
            <DataTable rows={att.data?.items} rowKey={(r) => r.course?._id} columns={[
              { key: 'course', header: 'Course', render: (r) => r.course?.code },
              { key: 'present', header: 'P' }, { key: 'late', header: 'L' }, { key: 'absent', header: 'A' },
              { key: 'percentage', header: '%', render: (r) => <Badge tone={r.percentage >= (att.data?.threshold ?? 75) ? 'green' : 'red'}>{formatPercent(r.percentage)}</Badge> },
            ]} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Marks</h3>
            <DataTable rows={res.data} columns={[
              { key: 'exam', header: 'Examination', render: (r) => `${r.course?.code} · ${r.examination?.title}` },
              { key: 'marks', header: 'Marks', render: (r) => `${r.marksObtained}/${r.examination?.totalMarks}` },
              { key: 'grade', header: 'Grade', render: (r) => <span className="font-semibold">{r.grade}</span> },
              { key: 'pub', header: 'Published', render: (r) => (r.isPublished ? <Badge tone="green">Yes</Badge> : <Badge>No</Badge>) },
            ]} />
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function MyStudents() {
  const [params] = useSearchParams();
  const [course, setCourse] = useState(params.get('course') || '');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const debounced = useDebounce(search);
  const semester = params.get('semester') || '';
  const courses = useFetch(() => teacherService.myCourses(), []);
  const { data, loading, error, reload } = useFetch(() => teacherService.myStudents({ course, semester, search: debounced }), [course, semester, debounced]);

  return (
    <>
      <PageHeader title="My students" description="Students enrolled in your courses this semester." />
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar value={search} onChange={setSearch} placeholder="Search by name or ID" className="sm:w-72" />
          <FilterPanel onChange={(_, v) => setCourse(v)} filters={[{ name: 'course', label: 'Courses', value: course, options: (courses.data || []).map((a) => ({ value: a.course._id, label: `${a.course.code} - ${a.course.title}` })) }]} />
        </div>
        <DataTable loading={loading} error={error} onRetry={reload} rows={data} columns={[
          { key: 'studentId', header: 'Student ID', render: (s) => <span className="font-mono text-xs">{s.studentId}</span> },
          { key: 'fullName', header: 'Name', render: (s) => <div><p className="font-medium">{s.fullName}</p><p className="text-xs text-slate-500">{s.user?.email}</p></div> },
          { key: 'department', header: 'Dept', render: (s) => s.department?.code },
          { key: 'semester', header: 'Sem' },
          { key: 'courses', header: 'Your courses', render: (s) => <div className="flex flex-wrap gap-1">{s.courses.map((c) => <Badge key={c._id}>{c.code}</Badge>)}</div> },
          { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (s) => (
            <button type="button" className="btn-ghost btn-sm" onClick={() => setSelected(s)}><BarChart3 className="h-4 w-4" /> Performance</button>
          ) },
        ]} />
      </div>
      {selected && <PerformanceModal student={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
