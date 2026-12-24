import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PlusCircle, Search } from 'lucide-react';
import { fetchCategoriesApi, fetchTicketsApi } from '../api/tickets';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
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
import type { CategoryDto, TicketSummaryDto } from '../types/api';
import type { TicketPriority, TicketStatus } from '../types/ui';

export function TicketsListPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<TicketSummaryDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'updated'>('newest');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCategoriesApi()
      .then(setCategories)
      .catch(() => {
        // Non-blocking; filter list simply stays empty if categories fail to load.
      });
  }, []);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchTicketsApi({
        page,
        size: 10,
        status: statusFilter,
        priority: priorityFilter,
        categoryId: categoryFilter ? Number(categoryFilter) : '',
        q: appliedQuery,
        sort: sortBy,
      });
      setTickets(response.content);
      setTotalPages(Math.max(response.totalPages, 1));
      setTotalItems(response.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tickets.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, priorityFilter, categoryFilter, appliedQuery, sortBy]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  if (!user) return null;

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
          <p className="text-xs text-slate-400">
            {row.categoryName} · {row.teamName ?? 'Triage'}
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
      key: 'createdAt',
      header: 'Created',
      render: (row) => (
        <span className="text-xs text-slate-400">
          {new Date(row.createdAt).toLocaleDateString()}
        </span>
      ),
    },
  ];

  return (
    <AppShell
      pageTitle={user.role === 'EMPLOYEE' ? 'My Tickets' : 'All Support Tickets'}
      pageSubtitle="Search, filter, and track every IT request"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <Link
          to="/app/tickets/new"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-medium text-white hover:bg-violet-500"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Create Ticket
        </Link>
      }
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {error && (
          <Alert variant="error" title="Failed to load tickets">
            {error}
          </Alert>
        )}

        <Card>
          <CardBody>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(0);
                setAppliedQuery(searchInput);
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <Input
                label="Search"
                placeholder="ID, title, or keyword..."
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

              <Select
                label="Category"
                value={categoryFilter}
                onChange={(e) => {
                  setPage(0);
                  setCategoryFilter(e.target.value);
                }}
                placeholderOption="All categories"
                options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
              />

              <Select
                label="Sort"
                value={sortBy}
                onChange={(e) => {
                  setPage(0);
                  setSortBy(e.target.value as 'newest' | 'oldest' | 'updated');
                }}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'updated', label: 'Recently updated' },
                  { value: 'oldest', label: 'Oldest first' },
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
          emptyTitle="No matching tickets"
          emptyDescription="Adjust your search or filters, or create a new support ticket."
          caption="Filtered tickets table"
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
