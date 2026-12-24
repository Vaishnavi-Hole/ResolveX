import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  CircleDot,
  Clock,
  PlusCircle,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  fetchAdminOverviewApi,
  fetchTicketsApi,
  fetchTicketSummaryApi,
} from '../api/tickets';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  PriorityBadge,
  Skeleton,
  StatusBadge,
  type TableColumn,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type {
  AdminOverviewDto,
  TicketDashboardSummaryDto,
  TicketSummaryDto,
} from '../types/api';

export function DashboardPage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<TicketDashboardSummaryDto | null>(null);
  const [recentTickets, setRecentTickets] = useState<TicketSummaryDto[]>([]);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [summaryData, ticketPage, overview] = await Promise.all([
        fetchTicketSummaryApi(),
        fetchTicketsApi({ page: 0, size: 6, sort: 'updated' }),
        user.role === 'ADMIN' ? fetchAdminOverviewApi() : Promise.resolve(null),
      ]);
      setSummary(summaryData);
      setRecentTickets(ticketPage.content);
      setAdminOverview(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (!user) return null;

  const handleSignOut = async () => {
    await logout();
    notify({ title: 'Signed out', variant: 'info' });
    navigate('/login', { replace: true });
  };

  const columns: TableColumn<TicketSummaryDto>[] = [
    {
      key: 'ticketNumber',
      header: 'Ticket ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-cyan-300">
          {row.ticketNumber}
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Subject',
      render: (row) => (
        <div>
          <p className="font-medium text-white">{row.title}</p>
          <p className="text-xs text-slate-400">{row.categoryName}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <PriorityBadge priority={row.priority} />,
    },
    {
      key: 'updatedAt',
      header: 'Last Updated',
      render: (row) => (
        <span className="text-xs text-slate-400">
          {new Date(row.updatedAt).toLocaleString()}
        </span>
      ),
    },
  ];

  const statCards = [
    {
      label: 'Open',
      value: summary?.openCount ?? 0,
      icon: <CircleDot className="h-5 w-5 text-cyan-300" />,
      bg: 'bg-cyan-500/15',
    },
    {
      label: 'In Progress',
      value: summary?.inProgressCount ?? 0,
      icon: <Wrench className="h-5 w-5 text-violet-300" />,
      bg: 'bg-violet-500/15',
    },
    {
      label: 'Waiting for Employee',
      value: summary?.waitingForEmployeeCount ?? 0,
      icon: <Clock className="h-5 w-5 text-amber-300" />,
      bg: 'bg-amber-500/15',
    },
    {
      label: 'Resolved',
      value: summary?.resolvedCount ?? 0,
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-300" />,
      bg: 'bg-emerald-500/15',
    },
  ];

  return (
    <AppShell
      pageTitle="Support Dashboard"
      pageSubtitle={`Welcome back, ${user.fullName} · ${user.department}`}
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void handleSignOut()}
      topBarActions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDashboard()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Link
            to="/app/tickets/new"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-medium text-white transition hover:bg-violet-500"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Create Ticket
          </Link>
        </div>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {error && (
          <Alert variant="error" title="Could not load dashboard">
            {error}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => (
            <Card key={card.label}>
              <CardBody className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">{card.label}</p>
                  {loading ? (
                    <Skeleton className="mt-2 h-7 w-12" />
                  ) : (
                    <p className="mt-1 text-2xl font-semibold text-white">{card.value}</p>
                  )}
                </div>
                <div className={`rounded-xl p-3 ${card.bg}`} aria-hidden="true">
                  {card.icon}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>

        {adminOverview && (
          <Alert
            variant={
              (adminOverview.overdueTickets ?? 0) > 0 ? 'warning' : 'info'
            }
            title="Administrator Operational Summary"
          >
            Organization totals: {adminOverview.activeUsers} active of {adminOverview.totalUsers}{' '}
            users · {adminOverview.totalTickets} total tickets ({adminOverview.openTickets} open,{' '}
            {adminOverview.inProgressTickets} in progress,{' '}
            {adminOverview.approachingTickets ?? 0} SLA approaching,{' '}
            {adminOverview.overdueTickets ?? 0} SLA overdue).
          </Alert>
        )}

        <Card>
          <CardHeader
            title={
              user.role === 'EMPLOYEE'
                ? 'My Recently Updated Tickets'
                : 'Recently Updated Organization Tickets'
            }
            subtitle="Click any ticket to inspect details, comments, attachments, and history"
            action={
              <Link
                to="/app/tickets"
                className="text-xs font-medium text-cyan-300 transition hover:text-cyan-200"
              >
                View all tickets ({summary?.totalCount ?? 0}) →
              </Link>
            }
          />
          <CardBody>
            <DataTable
              columns={columns}
              data={recentTickets}
              getRowKey={(row) => row.id}
              loading={loading}
              onRowClick={(row) => navigate(`/app/tickets/${row.id}`)}
              emptyTitle="No tickets yet"
              emptyDescription="Submit an IT support request to track its progress here."
              emptyAction={
                <Link
                  to="/app/tickets/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500"
                >
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Ticket
                </Link>
              }
              caption="Recently updated tickets"
            />
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
