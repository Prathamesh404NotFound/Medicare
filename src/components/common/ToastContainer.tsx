import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useMediCare } from '../../context/MediCareContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useMediCare();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : t.type === 'error' ? (
            <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
          ) : (
            <Info className="h-5 w-5 text-[#0D7377] dark:text-teal-400 shrink-0" />
          );

        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E8EDF2] bg-white p-3.5 shadow-lg dark:border-slate-800 dark:bg-slate-900"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#172B3A] dark:text-slate-100">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#738294] dark:text-slate-400">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label={`Dismiss ${t.title}`}
              className="rounded-md p-1 text-[#738294] hover:bg-slate-100 hover:text-[#172B3A] dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
