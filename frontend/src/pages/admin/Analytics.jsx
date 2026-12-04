import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, GraduationCap, Archive, Percent, TrendingUp } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import Card from '@/components/Card.jsx';
import DataTable from '@/components/DataTable.jsx';
import DashboardCard from '@/components/DashboardCard.jsx';
import ChartCard, { CHART_COLORS } from '@/components/ChartCard.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useSemesterOptions, useDepartmentOptions, toOptions, semesterLabel } from '@/hooks/useOptions.js';
import { reportService } from '@/services/resources.js';
import { downloadFile, parseError } from '@/services/api.js';
import { useToast } from '@/context/ToastContext.jsx';
import { formatDate, formatPercent, capitalize } from '@/utils/format.js';

export default function Analytics() {
  const toast = useToast();
  const { data: semesters } = useSemesterOptions();
  const { data: departments } = useDepartmentOptions();
  const [filters, setFilters] = useState({ semester: '', department: '' });
  const key = [filters.semester, filters.department];
  const students = useFetch(() => reportService.students(), []);
  const grades = useFetch(() => reportService.grades(), []);
  const depts = useFetch(() => reportService.departments(), []);
  const enrollments = useFetch(() => reportService.enrollments(filters), key);
  const exams = useFetch(() => reportService.examinations(filters), key);

  const csv = (path, name) => async () => {
    try { await downloadFile(`/reports/${path}`, filters, name); } catch (e) { toast.error(parseError(e).message); }
  };
  const csvBtn = (path, name) => <button type="button" className="btn-secondary btn-sm" onClick={csv(path, name)}><Download className="h-3.5 w-3.5" /> CSV</button>;

  const examRows = exams.data || [];
  const totalResults = examRows.reduce((s, e) => s + e.students, 0);
  const totalPassed = examRows.reduce((s, e) => s + e.passed, 0);
  const overallPass = totalResults ? Math.round((totalPassed / totalResults) * 10000) / 100 : null;

  return (
    <>
      <PageHeader title="Reports & analytics" description="Institution-wide statistics generated from live records."
        actions={<FilterPanel onChange={(n, v) => setFilters((f) => ({ ...f, [n]: v }))} filters={[
          { name: 'semester', label: 'Semesters', allLabel: 'Current semester', value: filters.semester, options: toOptions(semesters, semesterLabel) },
          { name: 'department', label: 'Departments', value: filters.department, options: toOptions(departments, 'code') },
        ]} />} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard title="Active students" value={students.data?.active} icon={GraduationCap} />
        <DashboardCard title="Archived students" value={students.data?.archived} icon={Archive} accent="slate" />
        <DashboardCard title="Published exams" value={examRows.length} icon={TrendingUp} accent="amber" />
        <DashboardCard title="Overall pass rate" value={formatPercent(overallPass)} icon={Percent} accent={overallPass >= 50 ? 'green' : 'red'} hint={`${totalPassed}/${totalResults} results`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartCard title="Students by semester" isEmpty={!students.data?.bySemester?.length}>
          <BarChart data={students.data?.bySemester} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="semester" tickFormatter={(v) => `S${v}`} tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip labelFormatter={(v) => `Semester ${v}`} />
            <Bar dataKey="count" name="Students" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
        <ChartCard title="Grade distribution" description="All published results" isEmpty={!grades.data?.some((g) => g.count)}>
          <BarChart data={grades.data} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="grade" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="count" name="Results" radius={[4, 4, 0, 0]}>
              {(grades.data || []).map((g, i) => <Cell key={g.grade} fill={g.grade === 'F' ? '#dc2626' : CHART_COLORS[i % 3]} />)}
            </Bar>
          </BarChart>
        </ChartCard>
        <ChartCard title="Students by gender" isEmpty={!students.data?.byGender?.length}>
          <PieChart>
            <Pie data={(students.data?.byGender || []).map((g) => ({ ...g, name: capitalize(String(g.gender).replace(/_/g, ' ')) }))} dataKey="count" nameKey="name" outerRadius={85}>
              {(students.data?.byGender || []).map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
            </Pie>
            <Tooltip />
            <Legend iconType="circle" />
          </PieChart>
        </ChartCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Department statistics" actions={csvBtn('departments', 'department-statistics.csv')} bodyClassName="p-0">
          <DataTable loading={depts.loading} error={depts.error} rows={depts.data} columns={[
            { key: 'code', header: 'Code', render: (d) => <span className="font-semibold">{d.code}</span> },
            { key: 'name', header: 'Department' },
            { key: 'students', header: 'Students' }, { key: 'teachers', header: 'Teachers' }, { key: 'courses', header: 'Courses' },
          ]} />
        </Card>
        <Card title="Course enrollment" actions={csvBtn('enrollments', 'course-enrollments.csv')} bodyClassName="p-0">
          <DataTable loading={enrollments.loading} error={enrollments.error} rows={enrollments.data} rowKey="courseId" columns={[
            { key: 'code', header: 'Course', render: (c) => <span><span className="font-semibold">{c.code}</span> {c.title}</span> },
            { key: 'department', header: 'Dept' },
            { key: 'enrolled', header: 'Enrolled' },
          ]} />
        </Card>
      </div>

      <div className="mt-6">
        <ChartCard title="Examination performance" description="Pass and average percentage per published examination" height={300} isEmpty={!examRows.length} actions={csvBtn('examinations', 'examination-performance.csv')}>
          <BarChart data={[...examRows].reverse().slice(-15).map((e) => ({ ...e, label: `${e.course} ${e.title}` }))} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="course" tick={{ fontSize: 12 }} />
            <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v, n) => [`${v}%`, n]} labelFormatter={(l, p) => p?.[0]?.payload?.label || l} />
            <Legend iconType="circle" />
            <Bar dataKey="passPercent" name="Pass %" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
            <Bar dataKey="averagePercent" name="Average %" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
        <Card className="mt-6" bodyClassName="p-0">
          <DataTable loading={exams.loading} error={exams.error} rows={examRows} rowKey="examId" columns={[
            { key: 'course', header: 'Course', render: (e) => <span className="font-semibold">{e.course}</span> },
            { key: 'title', header: 'Examination' },
            { key: 'examDate', header: 'Date', render: (e) => formatDate(e.examDate) },
            { key: 'students', header: 'Students' }, { key: 'passed', header: 'Passed' }, { key: 'failed', header: 'Failed' },
            { key: 'passPercent', header: 'Pass %', render: (e) => <Badge tone={e.passPercent >= 50 ? 'green' : 'red'}>{formatPercent(e.passPercent)}</Badge> },
            { key: 'averagePercent', header: 'Average', render: (e) => formatPercent(e.averagePercent) },
          ]} />
        </Card>
      </div>
    </>
  );
}
