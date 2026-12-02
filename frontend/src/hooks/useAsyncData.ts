import { useCallback, useEffect, useRef, useState } from 'react';
import { recordSuccessfulApiSync } from '../hooks/useNetworkStatus';
import { extractApiError } from '../services/apiClient';

export function useAsyncData<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError('You are currently offline. Live air quality measurements cannot be fetched until network connectivity returns.');
      setLoading(false);
      return;
    }
    try {
      const result = await fetcher();
      if (!mountedRef.current) return;
      setData(result);
      recordSuccessfulApiSync();
    } catch (err) {
      if (!mountedRef.current) return;
      setError(extractApiError(err));
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, loading, error, reload: load, setData };
}
