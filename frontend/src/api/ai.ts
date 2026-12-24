import type {
  RagAskResponse,
  SimilarTicketDto,
  TicketAssistResponse,
} from '../types/api';
import { apiRequest } from './client';

export function assistTicketDraftApi(payload: {
  title: string;
  description?: string;
}): Promise<TicketAssistResponse> {
  return apiRequest<TicketAssistResponse>('/api/ai/ticket-assist', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchSimilarTicketsApi(ticketId: number): Promise<SimilarTicketDto[]> {
  return apiRequest<SimilarTicketDto[]>(`/api/ai/tickets/${ticketId}/similar`, {
    suppressUnauthorizedCallback: true,
  });
}

export function askTroubleshootingAssistantApi(payload: {
  question: string;
  ticketId?: number;
}): Promise<RagAskResponse> {
  return apiRequest<RagAskResponse>('/api/ai/rag/ask', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
