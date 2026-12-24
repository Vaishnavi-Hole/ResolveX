export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';

export async function fetchBackendHealth(signal?: AbortSignal): Promise<HealthStatus> {
  const endpoint = API_BASE_URL ? `${API_BASE_URL}/api/health` : '/api/health';
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Backend responded with HTTP ${response.status}`);
  }

  return (await response.json()) as HealthStatus;
}
