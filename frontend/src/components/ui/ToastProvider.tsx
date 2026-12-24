import { useCallback, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { ToastContext } from '../../hooks/useToast';
import type { ToastItem, ToastVariant } from '../../types/ui';

const TOAST_STYLES: Record<ToastVariant, { border: string; icon: ReactNode }> = {
  info: {
    border: 'border-cyan-500/40 bg-slate-900/95 text-slate-100',
    icon: <Info className="h-4 w-4 text-cyan-400 shrink-0" />,
  },
  success: {
    border: 'border-emerald-500/40 bg-slate-900/95 text-slate-100',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />,
  },
  warning: {
    border: 'border-amber-500/40 bg-slate-900/95 text-slate-100',
    icon: <TriangleAlert className="h-4 w-4 text-amber-400 shrink-0" />,
  },
  error: {
    border: 'border-rose-500/45 bg-slate-900/95 text-slate-100',
    icon: <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({
      title,
      description,
      variant = 'info',
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.variant];
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border p-3.5 shadow-2xl shadow-black/50 backdrop-blur ${style.border}`}
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5" aria-hidden="true">
                  {style.icon}
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">{toast.title}</p>
                  {toast.description && (
                    <p className="mt-0.5 text-xs text-slate-300">{toast.description}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss toast"
                className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
