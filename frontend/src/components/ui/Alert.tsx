import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const ALERT_STYLES: Record<AlertVariant, { container: string; icon: ReactNode }> = {
  info: {
    container: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100',
    icon: <Info className="h-5 w-5 text-cyan-400 shrink-0" />,
  },
  success: {
    container: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100',
    icon: <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />,
  },
  warning: {
    container: 'border-amber-500/30 bg-amber-500/10 text-amber-100',
    icon: <TriangleAlert className="h-5 w-5 text-amber-400 shrink-0" />,
  },
  error: {
    container: 'border-rose-500/35 bg-rose-500/10 text-rose-100',
    icon: <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />,
  },
};

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

export function Alert({
  variant = 'info',
  title,
  children,
  onDismiss,
  className = '',
}: AlertProps) {
  const style = ALERT_STYLES[variant];
  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${style.container} ${className}`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5" aria-hidden="true">
          {style.icon}
        </span>
        <div>
          {title && <p className="font-semibold">{title}</p>}
          <div className={title ? 'mt-0.5 text-xs opacity-90' : 'text-xs'}>{children}</div>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-md p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
