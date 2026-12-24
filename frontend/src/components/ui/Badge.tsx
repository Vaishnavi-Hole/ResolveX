import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  Flame,
  Lock,
  Minus,
  Shield,
  Wrench,
} from 'lucide-react';
import type { SlaHealthState } from '../../types/api';
import type { TicketPriority, TicketStatus, UserRole } from '../../types/ui';

export type BadgeTone = 'neutral' | 'violet' | 'cyan' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-800/90 text-slate-200 ring-slate-700',
  violet: 'bg-violet-500/15 text-violet-200 ring-violet-500/35',
  cyan: 'bg-cyan-500/15 text-cyan-200 ring-cyan-500/35',
  success: 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/35',
  warning: 'bg-amber-500/15 text-amber-200 ring-amber-500/35',
  danger: 'bg-rose-500/15 text-rose-200 ring-rose-500/35',
};

export interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', icon, children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_CLASSES[tone]} ${className}`}
    >
      {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

const STATUS_META: Record<TicketStatus, { label: string; tone: BadgeTone; icon: ReactNode }> = {
  OPEN: { label: 'Open', tone: 'cyan', icon: <CircleDot className="h-3 w-3" /> },
  IN_PROGRESS: { label: 'In Progress', tone: 'violet', icon: <Wrench className="h-3 w-3" /> },
  WAITING_FOR_EMPLOYEE: {
    label: 'Waiting for Employee',
    tone: 'warning',
    icon: <Clock className="h-3 w-3" />,
  },
  RESOLVED: { label: 'Resolved', tone: 'success', icon: <CheckCircle2 className="h-3 w-3" /> },
  CLOSED: { label: 'Closed', tone: 'neutral', icon: <Lock className="h-3 w-3" /> },
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone} icon={meta.icon}>
      {meta.label}
    </Badge>
  );
}

const PRIORITY_META: Record<TicketPriority, { label: string; tone: BadgeTone; icon: ReactNode }> = {
  LOW: { label: 'Low', tone: 'neutral', icon: <Minus className="h-3 w-3" /> },
  MEDIUM: { label: 'Medium', tone: 'cyan', icon: <CircleDot className="h-3 w-3" /> },
  HIGH: { label: 'High', tone: 'warning', icon: <AlertTriangle className="h-3 w-3" /> },
  CRITICAL: { label: 'Critical', tone: 'danger', icon: <Flame className="h-3 w-3" /> },
};

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const meta = PRIORITY_META[priority];
  return (
    <Badge tone={meta.tone} icon={meta.icon}>
      {meta.label}
    </Badge>
  );
}

const ROLE_META: Record<UserRole, { label: string; tone: BadgeTone }> = {
  EMPLOYEE: { label: 'Employee', tone: 'cyan' },
  AGENT: { label: 'Support Agent', tone: 'violet' },
  ADMIN: { label: 'Administrator', tone: 'warning' },
};

export function RoleBadge({ role }: { role: UserRole }) {
  const meta = ROLE_META[role];
  return (
    <Badge tone={meta.tone} icon={<Shield className="h-3 w-3" />}>
      {meta.label}
    </Badge>
  );
}

const SLA_META: Record<SlaHealthState, { label: string; tone: BadgeTone; icon: ReactNode }> = {
  ON_TRACK: { label: 'SLA On Track', tone: 'cyan', icon: <Clock className="h-3 w-3" /> },
  APPROACHING: { label: 'SLA Approaching', tone: 'warning', icon: <AlertTriangle className="h-3 w-3" /> },
  OVERDUE: { label: 'SLA Overdue', tone: 'danger', icon: <Flame className="h-3 w-3" /> },
  MET: { label: 'SLA Met', tone: 'success', icon: <CheckCircle2 className="h-3 w-3" /> },
  INACTIVE: { label: 'SLA Inactive', tone: 'neutral', icon: <Minus className="h-3 w-3" /> },
};

export function SlaBadge({ state }: { state: SlaHealthState }) {
  const meta = SLA_META[state];
  return (
    <Badge tone={meta.tone} icon={meta.icon}>
      {meta.label}
    </Badge>
  );
}
