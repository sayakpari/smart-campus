import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, ClipboardCheck, Award, Bell } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import DashboardCard from '@/components/DashboardCard.jsx';
import ChartCard from '@/components/ChartCard.jsx';
import Card from '@/components/Card.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import { ErrorState } from '@/components/EmptyState.jsx';
import { StatusBadge } from '@/components/Badge.jsx';
import { useFetch } from '@/hooks/useFetch.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { reportService } from '@/services/resources.js';
import { formatDate, formatPercent } from '@/utils/format.js';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => reportService.dashboard(), []);
  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading || !data) return (<><PageHeader title="Dashboard" /><CardsSkeleton /></>);
  const { totals, attendance } = data;
  const low = totals.attendancePercent !== null && totals.attendancePercent < attendance.threshold;

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} description={data.currentSemester ? `${data.currentSemester.name} ${data.currentSemester.academicYear}` : undefined} />
      {low && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          Your attendance ({formatPercent(totals.attendancePercent)}) is below the required {attendance.threshold}%. <Link to="/student/attendance" className="font-medium underline">View details</Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard title="Enrolled courses" value={totals.courses} icon={BookOpen} hint={`${totals.credits} credits`} />
        <DashboardCard title="Attendance" value={formatPercent(totals.attendancePercent)} icon={ClipboardCheck} accent={low ? 'red' : 'green'} hint="Current semester" />
        <DashboardCard title="Average grade point" value={totals.averageGradePoint ?? '—'} icon={Award} accent="amber" hint="Published results" />
        <DashboardCard title="Unread notifications" value={totals.unreadNotifications} icon={Bell} accent="slate" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard title="Attendance by course" isEmpty={!attendance.items.length}>
            <BarChart data={attendance.items.map((i) => ({ code: i.course?.code, percentage: i.percentage }))} margin={{ left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="code" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => [`${v}%`, 'Attendance']} />
              <ReferenceLine y={attendance.threshold} stroke="#dc2626" strokeDasharray="4 4" />
              <Bar dataKey="percentage" radius={[4, 4, 0, 0]}>
                {attendance.items.map((i, idx) => <Cell key={idx} fill={i.percentage >= attendance.threshold ? '#4338ca' : '#dc2626'} />)}
              </Bar>
            </BarChart>
          </ChartCard>
        </div>
        <Card title="Upcoming examinations" bodyClassName="p-0">
          {data.upcomingExams.length ? (
            <ul className="divide-y divide-slate-100">{data.upcomingExams.map((e) => (
              <li key={e._id} className="px-5 py-3"><p className="text-sm font-medium">{e.course?.code} · {e.title}</p><p className="text-xs text-slate-500">{formatDate(e.examDate, { weekday: 'short', month: 'short', day: 'numeric' })} · {e.totalMarks} marks</p></li>
            ))}</ul>
          ) : <p className="p-5 text-sm text-slate-500">No upcoming examinations.</p>}
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Recent results" actions={<Link to="/student/results" className="text-sm font-medium text-primary-700 hover:underline">All results</Link>} bodyClassName="p-0">
          {data.recentResults.length ? (
            <ul className="divide-y divide-slate-100">{data.recentResults.map((r) => (
              <li key={r._id} className="flex items-center justify-between px-5 py-3">
                <div><p className="text-sm font-medium">{r.course?.code} · {r.examination?.title}</p><p className="text-xs text-slate-500">{r.marksObtained}/{r.examination?.totalMarks} · {formatPercent(r.percentage)}</p></div>
                <div className="flex items-center gap-2"><span className="text-lg font-semibold">{r.grade}</span><StatusBadge status={r.isPass ? 'pass' : 'fail'} /></div>
              </li>
            ))}</ul>
          ) : <p className="p-5 text-sm text-slate-500">No published results yet.</p>}
        </Card>
        <Card title="Announcements" actions={<Link to="/student/announcements" className="text-sm font-medium text-primary-700 hover:underline">All</Link>} bodyClassName="p-0">
          {data.announcements.length ? (
            <ul className="divide-y divide-slate-100">{data.announcements.map((a) => (
              <li key={a._id} className="px-5 py-3"><div className="flex items-center gap-2"><p className="text-sm font-medium">{a.title}</p>{a.priority !== 'normal' && <StatusBadge status={a.priority} />}</div><p className="line-clamp-2 text-xs text-slate-500">{a.body}</p></li>
            ))}</ul>
          ) : <p className="p-5 text-sm text-slate-500">No announcements.</p>}
        </Card>
      </div>
    </>
  );
}
