import { Skeleton } from './LoadingSpinner.jsx';
import EmptyState, { ErrorState } from './EmptyState.jsx';

/**
 * Responsive data table with loading, empty and error states.
 * columns: [{ key, header, render?: (row) => node, className? }]
 */
export default function DataTable({ columns, rows, loading, error, onRetry, rowKey = '_id', empty, footer, onRowClick }) {
  const keyOf = typeof rowKey === 'function' ? rowKey : (r) => r[rowKey];
  return (
    <div className="overflow-hidden">
      {/* relative: absolutely positioned children (e.g. sr-only headers) must scroll inside this box,
          otherwise they stretch the page sideways on phones. */}
      <div className="relative overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>{columns.map((c) => <th key={c.key} scope="col" className={`th ${c.headerClassName || ''}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading && !rows?.length &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`sk${i}`}>{columns.map((c) => <td key={c.key} className="td"><Skeleton className="h-4 w-full max-w-[10rem]" /></td>)}</tr>
              ))}
            {!loading && !error && rows?.map((row, idx) => (
              <tr
                key={keyOf(row) ?? idx}
                className={`${onRowClick ? 'cursor-pointer' : ''} transition-colors hover:bg-slate-50/70`}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((c) => <td key={c.key} className={`td ${c.className || ''}`}>{c.render ? c.render(row, idx) : row[c.key] ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <ErrorState message={error.message} onRetry={onRetry} />}
      {!loading && !error && !rows?.length && (empty || <EmptyState title="No records found" message="Try adjusting your search or filters." />)}
      {footer}
    </div>
  );
}
