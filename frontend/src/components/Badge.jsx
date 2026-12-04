const TONES = {
  green: 'bg-green-50 text-green-700 ring-green-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  blue: 'bg-primary-50 text-primary-700 ring-primary-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export default function Badge({ tone = 'slate', children, className = '' }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone] || TONES.slate} ${className}`}>{children}</span>;
}

const STATUS_TONES = {
  active: 'green', enrolled: 'green', present: 'green', pass: 'green', published: 'green', completed: 'slate', approved: 'green', applied: 'green',
  inactive: 'red', absent: 'red', fail: 'red', withdrawn: 'red', cancelled: 'red', archived: 'slate', rejected: 'red',
  late: 'amber', pending: 'amber', scheduled: 'blue', upcoming: 'blue', draft: 'slate', urgent: 'red', important: 'amber', normal: 'slate',
};

export function StatusBadge({ status }) {
  if (!status) return null;
  const key = String(status).toLowerCase();
  return <Badge tone={STATUS_TONES[key] || 'slate'}>{key.charAt(0).toUpperCase() + key.slice(1)}</Badge>;
}
