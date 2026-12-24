import type { TicketPriority, TicketStatus, UserRole } from './ui';

export interface UserProfile {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  active: boolean;
  createdAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserProfile;
}

export interface ApiErrorPayload {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors?: Record<string, string>;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface CategoryDto {
  id: number;
  name: string;
  description: string | null;
  defaultTeamId: number | null;
  defaultTeamName: string | null;
  active: boolean;
}

export type TicketImpact = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TicketUrgency = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SlaHealthState = 'ON_TRACK' | 'APPROACHING' | 'OVERDUE' | 'MET' | 'INACTIVE';

export interface SlaStatusDto {
  policyActive: boolean;
  businessHoursRule: string;
  responseTargetMinutes: number;
  resolutionTargetMinutes: number;
  responseDueAt: string | null;
  resolutionDueAt: string | null;
  responseState: SlaHealthState;
  resolutionState: SlaHealthState;
}

export interface TicketSummaryDto {
  id: number;
  ticketNumber: string;
  title: string;
  description: string;
  categoryId: number;
  categoryName: string;
  impact: TicketImpact;
  urgency: TicketUrgency;
  priority: TicketPriority;
  status: TicketStatus;
  resolutionSummary: string | null;
  createdById: number;
  createdByName: string;
  assignedToId: number | null;
  assignedToName: string | null;
  teamId: number | null;
  teamName: string | null;
  createdAt: string;
  updatedAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  sla?: SlaStatusDto | null;
}

export interface AdminOverviewDto {
  totalUsers: number;
  activeUsers: number;
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  overdueTickets?: number;
  approachingTickets?: number;
}

export type CommentVisibility = 'PUBLIC' | 'INTERNAL';

export interface TicketCommentDto {
  id: number;
  authorId: number;
  authorName: string;
  authorRole: UserRole;
  body: string;
  visibility: CommentVisibility;
  createdAt: string;
}

export interface TicketAttachmentDto {
  id: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: number;
  uploadedByName: string;
  createdAt: string;
}

export interface TicketStatusHistoryDto {
  id: number;
  oldStatus: TicketStatus | null;
  newStatus: TicketStatus;
  changedById: number;
  changedByName: string;
  reason: string | null;
  createdAt: string;
}

export interface TicketAssignmentHistoryDto {
  id: number;
  oldAssigneeId: number | null;
  oldAssigneeName: string | null;
  newAssigneeId: number | null;
  newAssigneeName: string | null;
  changedById: number;
  changedByName: string;
  createdAt: string;
}

export interface TicketFeedbackDto {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface TicketDetailDto {
  ticket: TicketSummaryDto;
  comments: TicketCommentDto[];
  attachments: TicketAttachmentDto[];
  statusHistory: TicketStatusHistoryDto[];
  assignmentHistory: TicketAssignmentHistoryDto[];
  feedback: TicketFeedbackDto | null;
}

export interface TicketDashboardSummaryDto {
  openCount: number;
  inProgressCount: number;
  waitingForEmployeeCount: number;
  resolvedCount: number;
  closedCount: number;
  totalCount: number;
}

export interface CreateTicketRequest {
  title: string;
  description: string;
  categoryId: number;
  impact: TicketImpact;
  urgency: TicketUrgency;
}

export interface TeamSummaryDto {
  id: number;
  name: string;
  description: string | null;
}

export interface AgentOptionDto {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  teamIds: number[];
}

export interface AdminTeamDto {
  id: number;
  name: string;
  description: string | null;
  active: boolean;
  members: Array<{
    id: number;
    fullName: string;
    email: string;
    role: UserRole;
  }>;
  createdAt: string;
}

export interface SlaPolicyDto {
  id: number;
  priority: TicketPriority;
  responseTargetMinutes: number;
  resolutionTargetMinutes: number;
  active: boolean;
  updatedAt: string;
}

export interface AuditEventDto {
  id: number;
  actorId: number | null;
  actorName: string;
  entityType: string;
  entityId: number;
  action: string;
  safeMetadata: string | null;
  createdAt: string;
}

export interface NotificationDto {
  id: number;
  type: string;
  message: string;
  relatedTicketId: number | null;
  relatedTicketNumber: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export type ArticleStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface KnowledgeArticleDto {
  id: number;
  title: string;
  symptoms: string;
  problem: string;
  solution: string;
  categoryId: number;
  categoryName: string;
  status: ArticleStatus;
  createdById: number;
  createdByName: string;
  updatedAt: string;
}

export interface ClassificationSuggestionDto {
  suggestedCategoryId: number | null;
  suggestedCategoryName: string | null;
  suggestedPriority: TicketPriority;
  confidence: number;
  explanation: string;
  requiresHumanReview: boolean;
  providerMode: string;
}

export interface KbRecommendationDto {
  id: number;
  title: string;
  categoryName: string;
  snippet: string;
  score: number;
}

export interface SimilarTicketDto {
  id: number;
  ticketNumber: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  score: number;
}

export interface TicketAssistResponse {
  classification: ClassificationSuggestionDto;
  recommendedArticles: KbRecommendationDto[];
  similarTickets: SimilarTicketDto[];
}

export interface RagCitationDto {
  sourceType: string;
  sourceId: number;
  label: string;
  snippet: string;
  score: number;
}

export interface RagAskResponse {
  grounded: boolean;
  answer: string;
  citations: RagCitationDto[];
  providerMode: string;
  notice: string;
}
