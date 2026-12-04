import { Link } from 'react-router-dom';
import { BookOpen, ClipboardCheck, Users } from 'lucide-react';
import PageHeader from '@/components/PageHeader.jsx';
import FilterPanel from '@/components/FilterPanel.jsx';
import EmptyState, { ErrorState } from '@/components/EmptyState.jsx';
import { CardsSkeleton } from '@/components/LoadingSpinner.jsx';
import Badge from '@/components/Badge.jsx';
import { useState } from 'react';
import { useFetch } from '@/hooks/useFetch.js';
import { useSemesterOptions, toOptions, semesterLabel } from '@/hooks/useOptions.js';
import { teacherService } from '@/services/resources.js';

export default function MyCourses() {
  const [semester, setSemester] = useState('');
  const { data: semesters } = useSemesterOptions();
  const { data, loading, error, reload } = useFetch(() => teacherService.myCourses({ semester }), [semester]);

  return (
    <>
      <PageHeader title="My courses" description="Courses assigned to you."
        actions={<FilterPanel onChange={(_, v) => setSemester(v)} filters={[{ name: 'semester', label: 'Semesters', value: semester, options: toOptions(semesters, semesterLabel) }]} />} />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {loading && !data && <CardsSkeleton count={3} />}
      {data && !data.length && <div className="card"><EmptyState icon={BookOpen} title="No assigned courses" message="Courses assigned by the administrator will appear here." /></div>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((a) => (
          <div key={a._id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs font-semibold text-primary-700">{a.course.code}</p>
                <h2 className="mt-0.5 font-semibold text-slate-900">{a.course.title}</h2>
              </div>
              {a.semester?.isCurrent && <Badge tone="blue">Current</Badge>}
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-slate-500">{a.course.description || 'No description.'}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
              <Badge>{a.course.department?.code}</Badge><Badge>{a.course.credits} credits</Badge><Badge>{a.semester?.name} {a.semester?.academicYear}</Badge>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="flex items-center gap-1 text-sm text-slate-600"><Users className="h-4 w-4" /> {a.enrolledCount} enrolled</span>
              <div className="flex gap-1">
                <Link to={`/teacher/students?course=${a.course._id}&semester=${a.semester._id}`} className="btn-ghost btn-sm">Students</Link>
                <Link to={`/teacher/attendance?course=${a.course._id}&semester=${a.semester._id}`} className="btn-secondary btn-sm"><ClipboardCheck className="h-3.5 w-3.5" /> Attendance</Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
