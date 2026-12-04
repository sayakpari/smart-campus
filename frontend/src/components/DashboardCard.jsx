const ACCENTS = {
  primary: 'bg-primary-50 text-primary-700',
  green: 'bg-green-50 text-green-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  slate: 'bg-slate-100 text-slate-700',
};

export default function DashboardCard({ title, value, icon: Icon, accent = 'primary', hint }) {
  return (
    <div className="card flex items-start justify-between gap-4 p-5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value ?? '—'}</p>
        {hint && <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>}
      </div>
      {Icon && <div className={`rounded-lg p-2.5 ${ACCENTS[accent]}`}><Icon className="h-5 w-5" aria-hidden /></div>}
    </div>
  );
}
