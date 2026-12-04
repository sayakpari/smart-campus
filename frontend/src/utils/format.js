export const formatDate = (d, opts = { year: 'numeric', month: 'short', day: 'numeric' }) => {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { timeZone: 'UTC', ...opts });
};

export const formatDateTime = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const todayInput = () => new Date().toISOString().slice(0, 10);

export const formatPercent = (v) => (v === null || v === undefined ? '—' : `${Number(v).toFixed(v % 1 === 0 ? 0 : 1)}%`);

export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return formatDate(d);
};

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

export const capitalize = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);
