import type { LoginRequest, LoginResponse, UserProfile } from '../types/api';
import { apiRequest } from './client';

export function loginApi(payload: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
    suppressUnauthorizedCallback: true,
  });
}

export function logoutApi(): Promise<void> {
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST',
    suppressUnauthorizedCallback: true,
  });
}

export function fetchCurrentUserApi(): Promise<UserProfile> {
  return apiRequest<UserProfile>('/api/users/me', {
    method: 'GET',
    suppressUnauthorizedCallback: true,
  });
}
