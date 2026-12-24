import { useEffect, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Shield,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '../../types/ui';
import { RoleBadge } from '../ui/Badge';
import { BrandLogo } from './BrandLogo';

export interface ShellNavItem {
  label: string;
  to: string;
  icon: ReactNode;
  roles: UserRole[];
}

const DEFAULT_NAV_ITEMS: ShellNavItem[] = [
  {
    label: 'Dashboard',
    to: '/app',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ['EMPLOYEE', 'AGENT', 'ADMIN'],
  },
  {
    label: 'Create Ticket',
    to: '/app/tickets/new',
    icon: <PlusCircle className="h-4 w-4" />,
    roles: ['EMPLOYEE', 'AGENT', 'ADMIN'],
  },
  {
    label: 'My Tickets',
    to: '/app/tickets',
    icon: <ClipboardList className="h-4 w-4" />,
    roles: ['EMPLOYEE', 'AGENT', 'ADMIN'],
  },
  {
    label: 'Agent Queue',
    to: '/app/agent/queue',
    icon: <Shield className="h-4 w-4" />,
    roles: ['AGENT', 'ADMIN'],
  },
  {
    label: 'Knowledge Base',
    to: '/app/knowledge-base',
    icon: <BookOpen className="h-4 w-4" />,
    roles: ['EMPLOYEE', 'AGENT', 'ADMIN'],
  },
  {
    label: 'Notifications',
    to: '/app/notifications',
    icon: <Bell className="h-4 w-4" />,
    roles: ['EMPLOYEE', 'AGENT', 'ADMIN'],
  },
  {
    label: 'Users & Teams',
    to: '/app/admin/users',
    icon: <Users className="h-4 w-4" />,
    roles: ['ADMIN'],
  },
  {
    label: 'SLA & Categories',
    to: '/app/admin/settings',
    icon: <Sliders className="h-4 w-4" />,
    roles: ['ADMIN'],
  },
  {
    label: 'Profile & Settings',
    to: '/app/profile',
    icon: <Settings className="h-4 w-4" />,
    roles: ['EMPLOYEE', 'AGENT', 'ADMIN'],
  },
];

export interface AppShellProps {
  pageTitle: string;
  pageSubtitle?: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  onSignOut?: () => void;
  topBarActions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  pageTitle,
  pageSubtitle,
  userName,
  userEmail,
  userRole,
  onSignOut,
  topBarActions,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = DEFAULT_NAV_ITEMS.filter((item) =>
    item.roles.includes(userRole)
  );

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [mobileMenuOpen]);

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Primary workspace navigation" className="space-y-1 px-3 py-4">
      {visibleNavItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/app'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-violet-600/20 text-violet-200 ring-1 ring-inset ring-violet-500/35'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`
          }
        >
          <span aria-hidden="true" className="shrink-0">
            {item.icon}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-800/80 lg:bg-slate-950">
        <div className="flex h-16 items-center border-b border-slate-800/80 px-5">
          <BrandLogo to="/" showTagline />
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
        <div className="border-t border-slate-800/80 p-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-white">{userName}</p>
              <RoleBadge role={userRole} />
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-400">{userEmail}</p>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-slate-950">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <BrandLogo to="/" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>
            <div className="border-t border-slate-800 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-white">{userName}</span>
                <RoleBadge role={userRole} />
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="text-xs text-slate-400">{pageSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">{topBarActions}</div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
