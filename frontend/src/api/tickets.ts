import type {
  AdminOverviewDto,
  AgentOptionDto,
  CategoryDto,
  CommentVisibility,
  CreateTicketRequest,
  PageResponse,
  TeamSummaryDto,
  TicketAttachmentDto,
  TicketCommentDto,
  TicketDashboardSummaryDto,
  TicketDetailDto,
  TicketFeedbackDto,
  TicketSummaryDto,
} from '../types/api';
import type { TicketPriority, TicketStatus } from '../types/ui';
import { apiRequest, getStoredToken } from './client';

export interface TicketListParams {
  page?: number;
  size?: number;
  status?: TicketStatus | '';
  priority?: TicketPriority | '';
  categoryId?: number | '';
  queue?: 'all' | 'mine' | 'team' | 'unassigned' | '';
  q?: string;
  sort?: 'newest' | 'oldest' | 'updated';
}

export function fetchCategoriesApi(): Promise<CategoryDto[]> {
  return apiRequest<CategoryDto[]>('/api/categories');
}

export function fetchTicketSummaryApi(): Promise<TicketDashboardSummaryDto> {
  return apiRequest<TicketDashboardSummaryDto>('/api/tickets/summary');
}

export function fetchTicketsApi(
  params: TicketListParams = {}
): Promise<PageResponse<TicketSummaryDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page ?? 0));
  search.set('size', String(params.size ?? 10));
  if (params.status) search.set('status', params.status);
  if (params.priority) search.set('priority', params.priority);
  if (params.categoryId) search.set('categoryId', String(params.categoryId));
  if (params.queue && params.queue !== 'all') search.set('queue', params.queue);
  if (params.q && params.q.trim()) search.set('q', params.q.trim());
  if (params.sort) search.set('sort', params.sort);

  return apiRequest<PageResponse<TicketSummaryDto>>(`/api/tickets?${search.toString()}`);
}

export function fetchSupportTeamsApi(): Promise<TeamSummaryDto[]> {
  return apiRequest<TeamSummaryDto[]>('/api/support/teams');
}

export function fetchSupportAgentsApi(): Promise<AgentOptionDto[]> {
  return apiRequest<AgentOptionDto[]>('/api/support/agents');
}

export function assignTicketApi(
  ticketId: number,
  payload: { assigneeId?: number | null; teamId?: number | null }
): Promise<TicketSummaryDto> {
  return apiRequest<TicketSummaryDto>(`/api/tickets/${ticketId}/assign`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTicketStatusApi(
  ticketId: number,
  payload: { status: TicketStatus; reason?: string; resolutionSummary?: string }
): Promise<TicketSummaryDto> {
  return apiRequest<TicketSummaryDto>(`/api/tickets/${ticketId}/status`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTicketTriageApi(
  ticketId: number,
  payload: { priority?: TicketPriority; categoryId?: number }
): Promise<TicketSummaryDto> {
  return apiRequest<TicketSummaryDto>(`/api/tickets/${ticketId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function createTicketApi(payload: CreateTicketRequest): Promise<TicketSummaryDto> {
  return apiRequest<TicketSummaryDto>('/api/tickets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchTicketDetailApi(ticketId: number): Promise<TicketDetailDto> {
  return apiRequest<TicketDetailDto>(`/api/tickets/${ticketId}`);
}

export function addTicketCommentApi(
  ticketId: number,
  body: string,
  visibility: CommentVisibility = 'PUBLIC'
): Promise<TicketCommentDto> {
  return apiRequest<TicketCommentDto>(`/api/tickets/${ticketId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body, visibility }),
  });
}

export function confirmResolutionApi(ticketId: number): Promise<TicketSummaryDto> {
  return apiRequest<TicketSummaryDto>(`/api/tickets/${ticketId}/confirm-resolution`, {
    method: 'POST',
  });
}

export function reopenTicketApi(ticketId: number, reason: string): Promise<TicketSummaryDto> {
  return apiRequest<TicketSummaryDto>(`/api/tickets/${ticketId}/reopen`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function submitFeedbackApi(
  ticketId: number,
  rating: number,
  comment?: string
): Promise<TicketFeedbackDto> {
  return apiRequest<TicketFeedbackDto>(`/api/tickets/${ticketId}/feedback`, {
    method: 'POST',
    body: JSON.stringify({ rating, comment: comment?.trim() || undefined }),
  });
}

export function uploadTicketAttachmentApi(
  ticketId: number,
  file: File
): Promise<TicketAttachmentDto> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<TicketAttachmentDto>(`/api/tickets/${ticketId}/attachments`, {
    method: 'POST',
    body: formData,
  });
}

export async function downloadTicketAttachment(
  ticketId: number,
  attachmentId: number,
  fileName: string
): Promise<void> {
  const base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';
  const url = `${base}/api/tickets/${ticketId}/attachments/${attachmentId}`;
  const token = getStoredToken();
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) {
    throw new Error(`Attachment download failed (HTTP ${response.status})`);
  }
  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export function fetchAdminOverviewApi(): Promise<AdminOverviewDto> {
  return apiRequest<AdminOverviewDto>('/api/admin/overview');
}
