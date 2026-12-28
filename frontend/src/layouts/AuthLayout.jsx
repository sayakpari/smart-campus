import { GraduationCap } from 'lucide-react';

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-primary-950 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary-700 p-2"><GraduationCap className="h-6 w-6" aria-hidden /></div>
          <span className="text-lg font-semibold">Smart Campus</span>
        </div>
        <div>
          <h1 className="text-3xl font-semibold leading-tight">One place for every<br />academic workflow.</h1>
          <p className="mt-4 max-w-md text-primary-200">Students, faculty and administrators manage courses, attendance, examinations and results from a single secure portal.</p>
        </div>
        <p className="text-sm text-primary-400">© {new Date().getFullYear()} Smart Campus Institute of Technology (Demo)</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12">{children}</div>
    </div>
  );
}
