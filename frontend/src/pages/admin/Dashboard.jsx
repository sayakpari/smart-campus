import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts';
import { GraduationCap, Users, Building2, BookOpen, UserCheck, ClipboardCheck } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DashboardCard from '@/components/DashboardCard.jsx';
import ChartCard, { CHART_COLORS } from '@/components/ChartCard.jsx';
import Card from '@/components/Card.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import Badge, { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { reportService } from '@/services/resources.js';
import { formatDate, formatPercent } from '@/utils/format.js';

export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch(() => reportService.dashboard(), []);

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !data) return (<><PageHeader title="Dashboard" /><CardsSkeleton count={6} /></>);

  const { totals, attendance, currentSemester } = data;
  const attendancePie = [
    { name: 'Present', value: attendance.present },
    { name: 'Late', value: attendance.late },
    { name: 'Absent', value: attendance.absent },
  ];

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        description={currentSemester ? `Current semester: ${currentSemester.name} ${currentSemester.academicYear}` : 'No current semester configured'}
        actions={<Link to="/admin/analytics" className="btn-secondary">View full reports</Link>}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <DashboardCard title="Students" value={totals.students} icon={GraduationCap} />
        <DashboardCard title="Teachers" value={totals.teachers} icon={Users} accent="green" />
        <DashboardCard title="Departments" value={totals.departments} icon={Building2} accent="slate" />
        <DashboardCard title="Courses" value={totals.courses} icon={BookOpen} accent="amber" />
        <DashboardCard title="Enrollments" value={totals.enrollments} icon={UserCheck} hint="Current semester" />
        <DashboardCard title="Attendance" value={formatPercent(attendance.percentage)} icon={ClipboardCheck} accent={attendance.percentage >= 75 ? 'green' : 'red'} hint={`${attendance.total} records`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard title="Course enrollments" description="Top courses this semester" isEmpty={!data.courseEnrollments.length}>
            <BarChart data={data.courseEnrollments} margin={{ left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="code" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => [v, 'Enrolled']} labelFormatter={(l, p) => p?.[0]?.payload?.title || l} />
              <Bar dataKey="enrolled" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartCard>
        </div>
        <ChartCard title="Attendance breakdown" description="Current semester" isEmpty={!attendance.total}>
          <PieChart>
            <Pie data={attendancePie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
              {attendancePie.map((_, i) => <Cell key={i} fill={['#16a34a', '#d97706', '#dc2626'][i]} />)}
            </Pie>
            <Tooltip />
            <Legend iconType="circle" />
          </PieChart>
        </ChartCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard title="Department statistics" isEmpty={!data.departments.length}>
          <BarChart data={data.departments} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="code" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend iconType="circle" />
            <Bar dataKey="students" name="Students" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
            <Bar dataKey="teachers" name="Teachers" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} />
            <Bar dataKey="courses" name="Courses" fill={CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
        <ChartCard title="Academic performance" description="Pass % for recently published examinations" isEmpty={!data.examPerformance.length}>
          <BarChart data={data.examPerformance.map((e) => ({ ...e, label: `${e.course} ${e.title}` }))} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="course" tick={{ fontSize: 12 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
            <Tooltip formatter={(v, n) => [`${v}%`, n]} labelFormatter={(l, p) => p?.[0]?.payload?.label || l} />
            <Legend iconType="circle" />
            <Bar dataKey="passPercent" name="Pass %" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
            <Bar dataKey="averagePercent" name="Average %" fill={CHART_COLORS[5]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Recent student registrations" actions={<Link to="/admin/students" className="text-sm font-medium text-primary-700 hover:underline">View all</Link>} bodyClassName="p-0">
          {data.recentStudents.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentStudents.map((s) => (
                <li key={s._id}>
                  <Link to={`/admin/students/${s._id}`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{s.fullName}</p>
                      <p className="text-xs text-slate-500">{s.studentId} · {s.department?.code} · Sem {s.semester}</p>
                    </div>
                    <span className="text-xs text-slate-500">{formatDate(s.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-slate-500">No students yet.</p>}
        </Card>
        <Card title="Recent announcements" actions={<Link to="/admin/announcements" className="text-sm font-medium text-primary-700 hover:underline">Manage</Link>} bodyClassName="p-0">
          {data.recentAnnouncements.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentAnnouncements.map((a) => (
                <li key={a._id} className="flex items-start justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.createdBy?.name} · {formatDate(a.publishAt)}</p>
                  </div>
                  <div className="flex shrink-0 gap-1"><Badge>{a.audience}</Badge><StatusBadge status={a.priority} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-slate-500">No announcements yet.</p>}
        </Card>
      </div>
    </>
  );
}
