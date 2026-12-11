import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Read/write a single query param so filters, tabs and pagination survive Back and shared links.
 * Tabs and pagination push a history entry; pass { replace: true } for free-text search.
 */
export function useUrlParam(key: string, fallback = '', opts: { replace?: boolean } = {}): [string, (v: string) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;
  const replace = !!opts.replace;
  const set = useCallback(
    (v: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (v === '' || v === fallback) next.delete(key);
          else next.set(key, v);
          if (key !== 'page') next.delete('page');
          return next;
        },
        { replace },
      );
    },
    [key, fallback, setParams, replace],
  );
  return [value, set];
}
