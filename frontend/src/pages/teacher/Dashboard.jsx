import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { BookOpen, GraduationCap, FileText, Bell, CircleCheck, Clock } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DashboardCard from '@/components/DashboardCard.jsx';
import ChartCard, { CHART_COLORS } from '@/components/ChartCard.jsx';
import Card from '@/components/Card.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import Badge from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { reportService } from '@/services/resources.js';
import { formatDate, formatPercent } from '@/utils/format.js';

export default function TeacherDashboard() {
  const { data, loading, error, reload } = useFetch(() => reportService.dashboard(), []);
  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !data) return (<><PageHeader title="Dashboard" /><CardsSkeleton /></>);

  return (
    <>
      <PageHeader title="Teacher dashboard" description={data.currentSemester ? `${data.currentSemester.name} ${data.currentSemester.academicYear}` : 'No current semester'}
        actions={<Link to="/teacher/attendance" className="btn-primary">Mark attendance</Link>} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard title="My courses" value={data.totals.courses} icon={BookOpen} />
        <DashboardCard title="My students" value={data.totals.students} icon={GraduationCap} accent="green" />
        <DashboardCard title="Upcoming exams" value={data.totals.upcomingExams} icon={FileText} accent="amber" />
        <DashboardCard title="Unread notifications" value={data.totals.unreadNotifications} icon={Bell} accent="slate" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Today's attendance" className="xl:col-span-1" bodyClassName="p-0">
          {data.courses.length ? (
            <ul className="divide-y divide-slate-100">
              {data.courses.map((c) => (
                <li key={c.courseId} className="flex items-center justify-between px-5 py-3">
                  <div><p className="text-sm font-medium">{c.code}</p><p className="text-xs text-slate-500">{c.enrolled} students · avg {formatPercent(c.attendancePercent)}</p></div>
                  {c.markedToday
                    ? <Badge tone="green"><CircleCheck className="mr-1 h-3 w-3" /> Marked</Badge>
                    : <Link to={`/teacher/attendance?course=${c.courseId}`} className="btn-secondary btn-sm"><Clock className="h-3.5 w-3.5" /> Mark</Link>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No courses assigned" message="Your administrator assigns courses each semester." />}
        </Card>
        <div className="xl:col-span-2">
          <ChartCard title="Average attendance by course" isEmpty={!data.courses.length}>
            <BarChart data={data.courses} margin={{ left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="code" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => [`${v}%`, 'Attendance']} />
              <Bar dataKey="attendancePercent" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartCard>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Upcoming examinations" bodyClassName="p-0">
          {data.upcomingExams.length ? (
            <ul className="divide-y divide-slate-100">{data.upcomingExams.map((e) => (
              <li key={e._id} className="px-5 py-3"><p className="text-sm font-medium">{e.course?.code} · {e.title}</p><p className="text-xs text-slate-500">{formatDate(e.examDate)}</p></li>
            ))}</ul>
          ) : <p className="p-5 text-sm text-slate-500">No upcoming examinations.</p>}
        </Card>
        <Card title="Marks pending publication" bodyClassName="p-0">
          {data.pendingMarks.length ? (
            <ul className="divide-y divide-slate-100">{data.pendingMarks.map((e) => (
              <li key={e._id}><Link to={`/teacher/marks?exam=${e._id}`} className="block px-5 py-3 hover:bg-slate-50"><p className="text-sm font-medium">{e.course?.code} · {e.title}</p><p className="text-xs text-slate-500">Held {formatDate(e.examDate)}</p></Link></li>
            ))}</ul>
          ) : <p className="p-5 text-sm text-slate-500">Nothing pending.</p>}
        </Card>
        <Card title="Announcements" actions={<Link to="/teacher/announcements" className="text-sm font-medium text-primary-700 hover:underline">All</Link>} bodyClassName="p-0">
          {data.announcements.length ? (
            <ul className="divide-y divide-slate-100">{data.announcements.map((a) => (
              <li key={a._id} className="px-5 py-3"><p className="text-sm font-medium">{a.title}</p><p className="line-clamp-2 text-xs text-slate-500">{a.body}</p></li>
            ))}</ul>
          ) : <p className="p-5 text-sm text-slate-500">No announcements.</p>}
        </Card>
      </div>

      {data.examPerformance.length > 0 && (
        <div className="mt-6">
          <ChartCard title="Examination performance" description="Published examinations in your courses">
            <BarChart data={data.examPerformance} margin={{ left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="course" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v, n) => [`${v}%`, n]} labelFormatter={(l, p) => (p?.[0]?.payload ? `${p[0].payload.course} ${p[0].payload.title}` : l)} />
              <Legend iconType="circle" />
              <Bar dataKey="passPercent" name="Pass %" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="averagePercent" name="Average %" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartCard>
        </div>
      )}
    </>
  );
}
