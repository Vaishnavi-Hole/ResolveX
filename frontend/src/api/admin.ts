import type {
  AdminTeamDto,
  AuditEventDto,
  CategoryDto,
  PageResponse,
  SlaPolicyDto,
  UserProfile,
} from '../types/api';
import type { UserRole } from '../types/ui';
import { apiRequest } from './client';

export function fetchAdminUsersApi(): Promise<UserProfile[]> {
  return apiRequest<UserProfile[]>('/api/admin/users');
}

export function createAdminUserApi(payload: {
  employeeCode: string;
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
}): Promise<UserProfile> {
  return apiRequest<UserProfile>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminUserApi(
  userId: number,
  payload: {
    fullName?: string;
    role?: UserRole;
    department?: string;
    active?: boolean;
  }
): Promise<UserProfile> {
  return apiRequest<UserProfile>(`/api/admin/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminTeamsApi(): Promise<AdminTeamDto[]> {
  return apiRequest<AdminTeamDto[]>('/api/admin/teams');
}

export function createAdminTeamApi(payload: {
  name: string;
  description?: string;
}): Promise<AdminTeamDto> {
  return apiRequest<AdminTeamDto>('/api/admin/teams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminTeamApi(
  teamId: number,
  payload: {
    name?: string;
    description?: string;
    active?: boolean;
    memberIds?: number[];
  }
): Promise<AdminTeamDto> {
  return apiRequest<AdminTeamDto>(`/api/admin/teams/${teamId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminCategoriesApi(): Promise<CategoryDto[]> {
  return apiRequest<CategoryDto[]>('/api/admin/categories');
}

export function createAdminCategoryApi(payload: {
  name: string;
  description?: string;
  defaultTeamId?: number | null;
  active?: boolean;
}): Promise<CategoryDto> {
  return apiRequest<CategoryDto>('/api/admin/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminCategoryApi(
  categoryId: number,
  payload: {
    name: string;
    description?: string;
    defaultTeamId?: number | null;
    active?: boolean;
  }
): Promise<CategoryDto> {
  return apiRequest<CategoryDto>(`/api/admin/categories/${categoryId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminSlaPoliciesApi(): Promise<SlaPolicyDto[]> {
  return apiRequest<SlaPolicyDto[]>('/api/admin/sla-policies');
}

export function updateAdminSlaPolicyApi(
  policyId: number,
  payload: {
    responseTargetMinutes: number;
    resolutionTargetMinutes: number;
    active?: boolean;
  }
): Promise<SlaPolicyDto> {
  return apiRequest<SlaPolicyDto>(`/api/admin/sla-policies/${policyId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminAuditEventsApi(
  page = 0,
  size = 10
): Promise<PageResponse<AuditEventDto>> {
  return apiRequest<PageResponse<AuditEventDto>>(
    `/api/admin/audit-events?page=${page}&size=${size}`
  );
}
