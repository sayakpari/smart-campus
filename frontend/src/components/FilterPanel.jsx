/**
 * Horizontal panel of filter selects.
 * filters: [{ name, label, options: [{value,label}], value }]
 */
export default function FilterPanel({ filters, onChange, children }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      {filters.map((f) => (
        <select
          key={f.name}
          className="input w-auto min-w-[9rem]"
          value={f.value ?? ''}
          aria-label={f.label}
          onChange={(e) => onChange(f.name, e.target.value)}
        >
          <option value="">{f.allLabel || `All ${f.label.toLowerCase()}`}</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
    </div>
  );
}
