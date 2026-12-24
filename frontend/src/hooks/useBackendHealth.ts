import { useCallback, useEffect, useState } from 'react';
import { fetchBackendHealth, type HealthStatus } from '../api/health';

export type HealthCheckState =
  | { status: 'loading' }
  | { status: 'up'; data: HealthStatus }
  | { status: 'down'; error: string };

export function useBackendHealth() {
  const [state, setState] = useState<HealthCheckState>({ status: 'loading' });

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setState({ status: 'loading' });
    try {
      const data = await fetchBackendHealth(signal);
      setState({ status: 'up', data });
    } catch (err) {
      if (signal?.aborted) return;
      const message = err instanceof Error ? err.message : 'Unable to reach ResolveX API';
      setState({ status: 'down', error: message });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  return { state, refresh };
}
