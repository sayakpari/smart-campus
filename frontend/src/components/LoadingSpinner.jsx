import { LoaderCircle } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading...', fullScreen = false, size = 'md' }) {
  const s = size === 'sm' ? 'h-4 w-4' : 'h-7 w-7';
  const content = (
    <div className="flex flex-col items-center justify-center gap-2 text-slate-500" role="status">
      <LoaderCircle className={`${s} animate-spin text-primary-600`} aria-hidden />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
  return fullScreen ? <div className="flex min-h-screen items-center justify-center">{content}</div> : content;
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-slate-200/70 ${className}`} />;
}

export function CardsSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5"><Skeleton className="mb-3 h-4 w-24" /><Skeleton className="h-8 w-16" /></div>
      ))}
    </div>
  );
}
