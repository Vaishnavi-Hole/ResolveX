import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Search, UserPlus } from 'lucide-react';
import { assignTicketApi, fetchTicketsApi } from '../api/tickets';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Button,
  Card,
  CardBody,
  DataTable,
  Input,
  Pagination,
  PriorityBadge,
  Select,
  SlaBadge,
  StatusBadge,
  type TableColumn,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { TicketSummaryDto } from '../types/api';
import type { TicketPriority, TicketStatus } from '../types/ui';

type QueueMode = 'all' | 'mine' | 'unassigned' | 'team';

const QUEUE_TABS: { id: QueueMode; label: string }[] = [
  { id: 'all', label: 'All Permitted' },
  { id: 'mine', label: 'Assigned to Me' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'team', label: 'Team Queue' },
];

export function AgentQueuePage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [queueMode, setQueueMode] = useState<QueueMode>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('');
  const [tickets, setTickets] = useState<TicketSummaryDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<number | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchTicketsApi({
        page,
        size: 10,
        queue: queueMode,
        status: statusFilter,
        priority: priorityFilter,
        q: appliedQuery,
        sort: 'updated',
      });
      setTickets(response.content);
      setTotalPages(Math.max(response.totalPages, 1));
      setTotalItems(response.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load agent queue.');
    } finally {
      setLoading(false);
    }
  }, [page, queueMode, statusFilter, priorityFilter, appliedQuery]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  if (!user) return null;

  const handleClaim = async (ticket: TicketSummaryDto) => {
    setClaimingId(ticket.id);
    try {
      await assignTicketApi(ticket.id, {
        assigneeId: user.id,
        teamId: ticket.teamId,
      });
      notify({
        title: `Claimed ${ticket.ticketNumber}`,
        description: `Assigned to ${user.fullName}`,
        variant: 'success',
      });
      await loadQueue();
    } catch (err) {
      notify({
        title: 'Could not claim ticket',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setClaimingId(null);
    }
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
      header: 'Subject & Requester',
      render: (row) => (
        <div>
          <p className="font-medium text-white">{row.title}</p>
          <p className="text-xs text-slate-400">
            {row.createdByName} · {row.teamName ?? 'General Triage'}
          </p>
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
      header: 'Priority & SLA',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={row.priority} />
          {row.sla && <SlaBadge state={row.sla.resolutionState} />}
        </div>
      ),
    },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (row) => (
        <span className="text-xs text-slate-300">
          {row.assignedToName ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <div
          className="flex justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {row.assignedToId !== user.id && row.status !== 'CLOSED' && (
            <Button
              variant="secondary"
              size="sm"
              loading={claimingId === row.id}
              onClick={() => void handleClaim(row)}
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            >
              Claim
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/app/tickets/${row.id}`)}
          >
            Open
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AppShell
      pageTitle="Support Agent Queue"
      pageSubtitle="Work on assigned tickets and permitted team queues"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadQueue()}
          loading={loading}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh Queue
        </Button>
      }
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {error && (
          <Alert variant="error" title="Queue unavailable">
            {error}
          </Alert>
        )}

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Agent queue filters">
          {QUEUE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={queueMode === tab.id}
              onClick={() => {
                setPage(0);
                setQueueMode(tab.id);
              }}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                queueMode === tab.id
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Card>
          <CardBody>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(0);
                setAppliedQuery(searchInput);
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <Input
                label="Search Queue"
                placeholder="Ticket ID, subject, keyword..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leadingIcon={<Search className="h-4 w-4" />}
              />

              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => {
                  setPage(0);
                  setStatusFilter(e.target.value as TicketStatus | '');
                }}
                placeholderOption="All statuses"
                options={[
                  { value: 'OPEN', label: 'Open' },
                  { value: 'IN_PROGRESS', label: 'In Progress' },
                  { value: 'WAITING_FOR_EMPLOYEE', label: 'Waiting for Employee' },
                  { value: 'RESOLVED', label: 'Resolved' },
                  { value: 'CLOSED', label: 'Closed' },
                ]}
              />

              <Select
                label="Priority"
                value={priorityFilter}
                onChange={(e) => {
                  setPage(0);
                  setPriorityFilter(e.target.value as TicketPriority | '');
                }}
                placeholderOption="All priorities"
                options={[
                  { value: 'LOW', label: 'Low' },
                  { value: 'MEDIUM', label: 'Medium' },
                  { value: 'HIGH', label: 'High' },
                  { value: 'CRITICAL', label: 'Critical' },
                ]}
              />
            </form>
          </CardBody>
        </Card>

        <DataTable
          columns={columns}
          data={tickets}
          getRowKey={(row) => row.id}
          loading={loading}
          onRowClick={(row) => navigate(`/app/tickets/${row.id}`)}
          emptyTitle="Queue is empty"
          emptyDescription="No permitted tickets match your selected queue view and filters."
          caption="Support agent queue"
        />

        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          onPageChange={setPage}
        />
      </div>
    </AppShell>
  );
}
