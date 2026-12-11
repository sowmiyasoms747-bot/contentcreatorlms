import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryBus } from '@/store/queryBus';
import { ApiError } from '@/services/http';

export interface QueryState<T> {
  data: T | undefined;
  loading: boolean;
  error: ApiError | null;
  refetch: () => void;
}

/**
 * Minimal data hook. Shows a loading state on first load, then refreshes silently
 * whenever a mutation invalidates the cache (useQueryBus) or deps change.
 */
export function useQuery<T>(fetcher: () => Promise<T>, deps: unknown[] = [], enabled = true): QueryState<T> {
  const tick = useQueryBus((s) => s.tick);
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<ApiError | null>(null);
  const [manual, setManual] = useState(0);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const hasData = useRef(false);
  const depsKey = JSON.stringify(deps);
  const lastDeps = useRef(depsKey);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let alive = true;
    if (lastDeps.current !== depsKey) {
      hasData.current = false;
      lastDeps.current = depsKey;
    }
    if (!hasData.current) setLoading(true);
    fetchRef
      .current()
      .then((d) => {
        if (!alive) return;
        hasData.current = true;
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof ApiError ? e : new ApiError(0, String(e)));
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [tick, manual, depsKey, enabled]);

  const refetch = useCallback(() => {
    hasData.current = false;
    setManual((m) => m + 1);
  }, []);
  return { data, loading, error, refetch };
}
