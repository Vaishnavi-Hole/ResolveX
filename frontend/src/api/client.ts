import type { ApiErrorPayload } from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';
const TOKEN_STORAGE_KEY = 'resolvex_access_token';

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted browser environments.
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; suppressUnauthorizedCallback?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, suppressUnauthorizedCallback = false, headers, ...rest } = options;
  const endpoint = API_BASE_URL ? `${API_BASE_URL}${path}` : path;

  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has('Accept')) {
    mergedHeaders.set('Accept', 'application/json');
  }
  if (rest.body && !(rest.body instanceof FormData) && !mergedHeaders.has('Content-Type')) {
    mergedHeaders.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      mergedHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(endpoint, {
    ...rest,
    headers: mergedHeaders,
  });

  if (!response.ok) {
    let message = `Request failed with HTTP ${response.status}`;
    let fieldErrors: Record<string, string> = {};

    try {
      const payload = (await response.json()) as Partial<ApiErrorPayload>;
      if (payload.message) {
        message = payload.message;
      }
      if (payload.fieldErrors) {
        fieldErrors = payload.fieldErrors;
      }
    } catch {
      // Non-JSON error body; keep status fallback message.
    }

    if (response.status === 401 && !suppressUnauthorizedCallback && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError(response.status, message, fieldErrors);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
