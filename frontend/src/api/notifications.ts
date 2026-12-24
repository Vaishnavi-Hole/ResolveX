import type { NotificationDto, PageResponse } from '../types/api';
import { apiRequest } from './client';

export function fetchNotificationsApi(
  unreadOnly = false,
  page = 0,
  size = 15
): Promise<PageResponse<NotificationDto>> {
  return apiRequest<PageResponse<NotificationDto>>(
    `/api/notifications?unreadOnly=${unreadOnly}&page=${page}&size=${size}`
  );
}

export function fetchUnreadNotificationCountApi(): Promise<{ unreadCount: number }> {
  return apiRequest<{ unreadCount: number }>('/api/notifications/unread-count', {
    suppressUnauthorizedCallback: true,
  });
}

export function markNotificationReadApi(id: number): Promise<NotificationDto> {
  return apiRequest<NotificationDto>(`/api/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export function markAllNotificationsReadApi(): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/api/notifications/read-all', {
    method: 'PATCH',
  });
}
