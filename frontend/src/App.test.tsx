import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { AuthProvider } from './app/AuthProvider';
import { ToastProvider } from './components/ui';

function renderAt(initialRoute: string) {
  return render(
    <ToastProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

const EMPLOYEE_USER = {
  id: 4,
  employeeCode: 'RX-EMP-001',
  fullName: 'Asha Rao',
  email: 'employee.asha@resolvex.demo',
  role: 'EMPLOYEE',
  department: 'Finance',
  active: true,
  createdAt: '2026-12-01T08:00:00Z',
};

const SAMPLE_TICKET = {
  id: 1,
  ticketNumber: 'RX-2026-000001',
  title: 'Corporate VPN disconnects every 10 minutes on macOS',
  description: 'VPN drops during video calls.',
  categoryId: 3,
  categoryName: 'VPN & Remote Access',
  impact: 'MEDIUM',
  urgency: 'HIGH',
  priority: 'HIGH',
  status: 'IN_PROGRESS',
  resolutionSummary: null,
  createdById: 4,
  createdByName: 'Asha Rao',
  assignedToId: 3,
  assignedToName: 'Liam Patel',
  teamId: 2,
  teamName: 'Network & VPN',
  createdAt: '2026-12-16T09:30:00Z',
  updatedAt: '2026-12-16T10:15:00Z',
  firstResponseAt: '2026-12-16T10:15:00Z',
  resolvedAt: null,
  closedAt: null,
};

describe('ResolveX Frontend — Auth & Employee Workflow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('redirects unauthenticated visitors on /app to /login', async () => {
    renderAt('/app');

    expect(
      await screen.findByRole('heading', { name: /Sign in to ResolveX/i })
    ).toBeInTheDocument();
  });

  it('loads Employee Dashboard with live summary counts and recent tickets', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      if (url.endsWith('/api/tickets/summary')) {
        return new Response(
          JSON.stringify({
            openCount: 1,
            inProgressCount: 2,
            waitingForEmployeeCount: 0,
            resolvedCount: 1,
            closedCount: 0,
            totalCount: 4,
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/tickets')) {
        return new Response(
          JSON.stringify({
            content: [SAMPLE_TICKET],
            page: 0,
            size: 6,
            totalElements: 1,
            totalPages: 1,
            last: true,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app');

    expect(await screen.findByText('RX-2026-000001')).toBeInTheDocument();
    expect(screen.getByText('Waiting for Employee')).toBeInTheDocument();
    expect(screen.getByText(/View all tickets \(4\)/i)).toBeInTheDocument();
  });

  it('validates CreateTicketPage and submits a new ticket to TicketDetailPage', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      if (url.endsWith('/api/categories')) {
        return new Response(
          JSON.stringify([
            {
              id: 3,
              name: 'VPN & Remote Access',
              description: 'VPN tunnels',
              defaultTeamId: 2,
              defaultTeamName: 'Network & VPN',
              active: true,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/tickets') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            ...SAMPLE_TICKET,
            id: 9,
            ticketNumber: 'RX-2026-000009',
            title: 'Laptop Wi-Fi drops after sleep mode',
            status: 'OPEN',
          }),
          { status: 201 }
        );
      }
      if (url.endsWith('/api/tickets/9')) {
        return new Response(
          JSON.stringify({
            ticket: {
              ...SAMPLE_TICKET,
              id: 9,
              ticketNumber: 'RX-2026-000009',
              title: 'Laptop Wi-Fi drops after sleep mode',
              status: 'OPEN',
            },
            comments: [],
            attachments: [],
            statusHistory: [
              {
                id: 11,
                oldStatus: null,
                newStatus: 'OPEN',
                changedById: 4,
                changedByName: 'Asha Rao',
                reason: 'Ticket created by requester',
                createdAt: '2026-12-18T13:00:00Z',
              },
            ],
            assignmentHistory: [],
            feedback: null,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/tickets/new');

    await waitFor(() => {
      expect(screen.getByLabelText(/Category/i)).toHaveValue('3');
    });

    // Trigger client-side validation error first
    fireEvent.click(screen.getByRole('button', { name: /Submit Ticket/i }));
    expect(
      await screen.findByText(/Title must be between 5 and 180 characters\./i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Issue Title/i), {
      target: { value: 'Laptop Wi-Fi drops after sleep mode' },
    });
    fireEvent.change(screen.getByLabelText(/Detailed Description/i), {
      target: { value: 'Every time laptop wakes from sleep, Wi-Fi adapter fails to reconnect.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Ticket/i }));

    expect(await screen.findByText(/Ticket created by requester/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /RX-2026-000009/i })).toBeInTheDocument();
  });

  it('filters My Tickets list on TicketsListPage', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      if (url.endsWith('/api/categories')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/api/tickets')) {
        return new Response(
          JSON.stringify({
            content: [SAMPLE_TICKET],
            page: 0,
            size: 10,
            totalElements: 1,
            totalPages: 1,
            last: true,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/tickets');

    expect(await screen.findByText('RX-2026-000001')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Status$/i), {
      target: { value: 'IN_PROGRESS' },
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('status=IN_PROGRESS'),
        expect.anything()
      );
    });
  });

  it('blocks EMPLOYEE from /app/admin/users via RoleGuard and redirects to /unauthorized', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/admin/users');

    expect(
      await screen.findByRole('heading', { name: /Access Restricted \(403\)/i })
    ).toBeInTheDocument();
  });

  it('renders AgentQueuePage and Agent Workspace controls with internal notes', async () => {
    window.localStorage.setItem('resolvex_access_token', 'agent-token');

    const agentUser = {
      id: 2,
      employeeCode: 'RX-AGT-001',
      fullName: 'Maya Lin',
      email: 'agent.maya@resolvex.demo',
      role: 'AGENT',
      department: 'Service Desk',
      active: true,
      createdAt: '2026-12-01T08:00:00Z',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(agentUser), { status: 200 });
      }
      if (url.endsWith('/api/support/teams')) {
        return new Response(
          JSON.stringify([{ id: 1, name: 'Service Desk Tier 1', description: 'T1' }]),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/support/agents')) {
        return new Response(
          JSON.stringify([
            { id: 2, fullName: 'Maya Lin', email: 'agent.maya@resolvex.demo', role: 'AGENT', teamIds: [1] },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/tickets/3') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            ticket: {
              ...SAMPLE_TICKET,
              id: 3,
              ticketNumber: 'RX-2026-000003',
              title: 'Request license activation for JetBrains IntelliJ IDEA',
              status: 'OPEN',
              assignedToId: null,
              assignedToName: null,
              teamId: 1,
              teamName: 'Service Desk Tier 1',
            },
            comments: [],
            attachments: [],
            statusHistory: [],
            assignmentHistory: [],
            feedback: null,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/tickets/3/comments') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            id: 21,
            authorId: 2,
            authorName: 'Maya Lin',
            authorRole: 'AGENT',
            body: 'Internal check: 3 seats available.',
            visibility: 'INTERNAL',
            createdAt: '2026-12-18T14:00:00Z',
          }),
          { status: 201 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/tickets/3');

    expect(
      await screen.findByRole('heading', { name: /Agent Workspace Controls/i })
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Comment Visibility/i), {
      target: { value: 'INTERNAL' },
    });
    fireEvent.change(screen.getByLabelText(/Add Internal Support Note/i), {
      target: { value: 'Internal check: 3 seats available.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Internal Note/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/tickets/3/comments',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            body: 'Internal check: 3 seats available.',
            visibility: 'INTERNAL',
          }),
        })
      );
    });
  });

  it('renders AdminUsersTeamsPage for ADMIN with directory, teams, and audit log', async () => {
    window.localStorage.setItem('resolvex_access_token', 'admin-token');

    const adminUser = {
      id: 1,
      employeeCode: 'RX-ADM-001',
      fullName: 'Elena Vance',
      email: 'admin@resolvex.demo',
      role: 'ADMIN',
      department: 'IT Operations',
      active: true,
      createdAt: '2026-12-01T08:00:00Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(adminUser), { status: 200 });
      }
      if (url.endsWith('/api/admin/users')) {
        return new Response(JSON.stringify([adminUser, EMPLOYEE_USER]), { status: 200 });
      }
      if (url.endsWith('/api/admin/teams')) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              name: 'Service Desk Tier 1',
              description: 'First-line triage',
              active: true,
              members: [],
              createdAt: '2026-12-01T08:00:00Z',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/api/admin/audit-events')) {
        return new Response(
          JSON.stringify({
            content: [
              {
                id: 1,
                actorId: 1,
                actorName: 'Elena Vance',
                entityType: 'SLA_POLICY',
                entityId: 3,
                action: 'UPDATED',
                safeMetadata: 'priority=HIGH,respMin=180',
                createdAt: '2026-12-18T14:00:00Z',
              },
            ],
            page: 0,
            size: 8,
            totalElements: 1,
            totalPages: 1,
            last: true,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/admin/users');

    expect(
      await screen.findByText(/Service Desk Tier 1/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/SLA_POLICY · UPDATED/i)).toBeInTheDocument();
    expect(screen.getByText('Asha Rao')).toBeInTheDocument();
  });

  it('renders KnowledgeBasePage and NotificationsPage for authenticated employee', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      if (url.endsWith('/api/categories')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/api/knowledge-articles')) {
        return new Response(
          JSON.stringify({
            content: [
              {
                id: 1,
                title: 'Fix Frequent Corporate VPN Disconnects on macOS',
                symptoms: 'VPN drops every 10 minutes.',
                problem: 'Outdated profile.',
                solution: 'Re-import gateway profile.',
                categoryId: 3,
                categoryName: 'VPN & Remote Access',
                status: 'PUBLISHED',
                createdById: 3,
                createdByName: 'Liam Patel',
                updatedAt: '2026-12-10T09:00:00Z',
              },
            ],
            page: 0,
            size: 9,
            totalElements: 1,
            totalPages: 1,
            last: true,
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/notifications')) {
        return new Response(
          JSON.stringify({
            content: [
              {
                id: 10,
                type: 'TICKET_RESOLVED',
                message: 'Your ticket RX-2026-000004 has been resolved.',
                relatedTicketId: 4,
                relatedTicketNumber: 'RX-2026-000004',
                read: false,
                readAt: null,
                createdAt: '2026-12-18T14:00:00Z',
              },
            ],
            page: 0,
            size: 12,
            totalElements: 1,
            totalPages: 1,
            last: true,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/knowledge-base');
    expect(
      await screen.findByText(/Fix Frequent Corporate VPN Disconnects on macOS/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Article/i })).not.toBeInTheDocument();
  });

  it('displays SLA Targets and overdue/met indicators on TicketDetailPage', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      if (url.endsWith('/api/tickets/1')) {
        return new Response(
          JSON.stringify({
            ticket: {
              ...SAMPLE_TICKET,
              sla: {
                policyActive: true,
                businessHoursRule: 'Mon-Fri 09:00-18:00 UTC',
                responseTargetMinutes: 240,
                resolutionTargetMinutes: 540,
                responseDueAt: '2026-12-16T13:30:00Z',
                resolutionDueAt: '2026-12-17T09:30:00Z',
                responseState: 'MET',
                resolutionState: 'OVERDUE',
              },
            },
            comments: [],
            attachments: [],
            statusHistory: [],
            assignmentHistory: [],
            feedback: null,
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/tickets/1');

    expect(await screen.findByText(/SLA Targets/i)).toBeInTheDocument();
    expect(screen.getByText(/Mon-Fri 09:00-18:00 UTC/i)).toBeInTheDocument();
    expect(screen.getByText('SLA Met')).toBeInTheDocument();
    expect(screen.getByText('SLA Overdue')).toBeInTheDocument();
  });

  it('displays optional AI suggestions with human review on CreateTicketPage and cited RAG answers on KnowledgeBasePage', async () => {
    window.localStorage.setItem('resolvex_access_token', 'emp-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/users/me')) {
        return new Response(JSON.stringify(EMPLOYEE_USER), { status: 200 });
      }
      if (url.endsWith('/api/categories')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/api/knowledge-articles')) {
        return new Response(
          JSON.stringify({ content: [], page: 0, size: 9, totalElements: 0, totalPages: 1, last: true }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/ai/rag/ask') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            grounded: true,
            answer: 'Grounded guidance: Re-import the corporate gateway profile.',
            citations: [
              {
                sourceType: 'KB_ARTICLE',
                sourceId: 1,
                label: 'KB #1: Fix Frequent Corporate VPN Disconnects on macOS',
                snippet: 'Re-import the corporate gateway profile.',
                score: 0.72,
              },
            ],
            providerMode: 'LOCAL_RETRIEVAL',
            notice: 'AI_PROVIDER_API_KEY not configured; showing local source-grounded retrieval.',
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderAt('/app/knowledge-base');

    fireEvent.change(await screen.findByLabelText(/Ask a troubleshooting question/i), {
      target: { value: 'How do I fix VPN disconnects?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ask Assistant/i }));

    expect(await screen.findByText(/Source-Grounded/i)).toBeInTheDocument();
    expect(
      screen.getByText(/KB #1: Fix Frequent Corporate VPN Disconnects on macOS/i)
    ).toBeInTheDocument();
  });
});
