import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, ShieldCheck, Ticket, Users } from 'lucide-react';
import { fetchAdminOverviewApi, fetchTicketsApi } from '../api/tickets';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  Pagination,
  PriorityBadge,
  StatusBadge,
  type TableColumn,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { AdminOverviewDto, TicketSummaryDto } from '../types/api';

export function WorkspaceShellPage({ sectionTitle }: { sectionTitle?: string }) {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<TicketSummaryDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverviewDto | null>(null);

  const loadWorkspaceData = useCallback(
    async (targetPage: number) => {
      if (!user) return;
      setLoading(true);
      setLoadError(null);
      try {
        const [ticketPage, overview] = await Promise.all([
          fetchTicketsApi({ page: targetPage, size: 10 }),
          user.role === 'ADMIN' ? fetchAdminOverviewApi() : Promise.resolve(null),
        ]);
        setTickets(ticketPage.content);
        setTotalPages(Math.max(ticketPage.totalPages, 1));
        setTotalItems(ticketPage.totalElements);
        setAdminOverview(overview);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load workspace data.';
        setLoadError(msg);
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    void loadWorkspaceData(page);
  }, [loadWorkspaceData, page]);

  if (!user) {
    return null;
  }

  const handleSignOut = async () => {
    await logout();
    notify({
      title: 'Signed out',
      description: 'Your session token has been revoked.',
      variant: 'info',
    });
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
      key: 'assignee',
      header: 'Assigned To',
      render: (row) => (
        <span className="text-xs text-slate-300">
          {row.assignedToName ?? 'Unassigned'}
        </span>
      ),
    },
  ];

  return (
    <AppShell
      pageTitle={sectionTitle ?? 'ResolveX Workspace'}
      pageSubtitle={`Signed in as ${user.fullName} · ${user.department} (${user.employeeCode})`}
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void handleSignOut()}
      topBarActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadWorkspaceData(page)}
          loading={loading}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {loadError && (
          <Alert variant="error" title="Failed to load workspace data">
            {loadError}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardBody className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Authorized Tickets</p>
                <p className="mt-1 text-2xl font-semibold text-white">{totalItems}</p>
              </div>
              <div className="rounded-xl bg-violet-500/15 p-3 text-violet-300">
                <Ticket className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Authenticated Role</p>
                <p className="mt-1 text-lg font-semibold text-white">{user.role}</p>
              </div>
              <div className="rounded-xl bg-cyan-500/15 p-3 text-cyan-300">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
            </CardBody>
          </Card>

          {adminOverview ? (
            <Card>
              <CardBody className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">Active Users (Admin)</p>
                  <p className="mt-1 text-2xl font-semibold text-white">
                    {adminOverview.activeUsers} / {adminOverview.totalUsers}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-500/15 p-3 text-amber-300">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">Department</p>
                  <p className="mt-1 text-lg font-semibold text-white">{user.department}</p>
                </div>
                <Badge tone="cyan">{user.employeeCode}</Badge>
              </CardBody>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader
            title={
              user.role === 'EMPLOYEE'
                ? 'My Authorized Tickets'
                : 'Organization Support Tickets'
            }
            subtitle="Live server-authorized records returned from GET /api/tickets"
          />
          <CardBody className="space-y-4">
            <DataTable
              columns={columns}
              data={tickets}
              getRowKey={(row) => row.id}
              loading={loading}
              emptyTitle="No tickets found"
              emptyDescription="No tickets are currently visible for your account."
              caption="Authorized tickets list"
            />
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setPage}
            />
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
