import { useCallback, useEffect, useRef, useState } from 'react';
import { parseError } from '@/services/api.js';

/**
 * Loads data from an async function and tracks loading / error state.
 * `deps` re-trigger the request; `reload()` refetches manually.
 */
export function useFetch(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const reqId = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) return;
    reqId.current += 1;
    const id = reqId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fnRef.current();
      if (id === reqId.current) setState({ data: res?.data ?? res, meta: res?.meta ?? null, loading: false, error: null });
    } catch (err) {
      if (id === reqId.current) setState((s) => ({ ...s, loading: false, error: parseError(err) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  useEffect(() => { load(); }, [load]);

  return { ...state, reload: load, setData: (updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })) };
}
