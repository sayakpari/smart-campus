import { useCallback, useState } from 'react';
import { parseError } from '@/services/api.js';
import { useToast } from '@/context/ToastContext.jsx';

/** Wraps a mutating call with pending state and success/error toasts. */
export function useAction() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const run = useCallback(async (fn, { success, onError } = {}) => {
    setPending(true);
    try {
      const res = await fn();
      if (success !== false) toast.success(typeof success === 'string' ? success : res?.message || 'Done');
      return res;
    } catch (err) {
      const e = parseError(err);
      if (onError) onError(e);
      toast.error(e.message);
      return undefined;
    } finally {
      setPending(false);
    }
  }, [toast]);
  return { run, pending };
}
