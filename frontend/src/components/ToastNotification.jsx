import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react';

const STYLES = {
  success: { icon: CircleCheck, cls: 'border-green-200 bg-green-50 text-green-800' },
  error: { icon: CircleX, cls: 'border-red-200 bg-red-50 text-red-800' },
  warning: { icon: TriangleAlert, cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  info: { icon: Info, cls: 'border-primary-200 bg-primary-50 text-primary-800' },
};

export default function ToastNotification({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6" aria-live="polite">
      {toasts.map((t) => {
        const { icon: Icon, cls } = STYLES[t.type] || STYLES.info;
        return (
          <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'} className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border px-4 py-3 shadow-md ${cls}`}>
            <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <p className="flex-1 text-sm">{t.message}</p>
            <button type="button" onClick={() => onDismiss(t.id)} className="opacity-60 hover:opacity-100" aria-label="Dismiss notification">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
