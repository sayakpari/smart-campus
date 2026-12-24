import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, ServerCrash } from 'lucide-react';
import { checkServerHealth, getServerStatus, subscribeServerStatus } from '@/services/api.js';

const POLL_MS = 5000;
const MAX_AUTO_TRIES = 36; // about 3 minutes, then manual retry only

/**
 * Shown when the API looks asleep (free hosting cold start). Polls /health, offers "Retry now",
 * and says when the server is ready again.
 */
export default function ServerWakeBanner({ pollMs = POLL_MS, maxTries = MAX_AUTO_TRIES }) {
  const [state, setState] = useState(getServerStatus() === 'waking' ? 'waking' : 'hidden'); // hidden | waking | gaveUp | ready
  const [tries, setTries] = useState(0);
  const [checking, setChecking] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => subscribeServerStatus((status) => {
    if (status === 'waking' && stateRef.current !== 'gaveUp') { setState('waking'); }
    if (status === 'ok' && (stateRef.current === 'waking' || stateRef.current === 'gaveUp')) setState('ready');
  }), []);

  const retry = useCallback(async () => {
    setChecking(true);
    setTries((t) => t + 1);
    await checkServerHealth();
    setChecking(false);
  }, []);

  // Automatic polling while waking.
  useEffect(() => {
    if (state !== 'waking') return undefined;
    if (tries >= maxTries) { setState('gaveUp'); return undefined; }
    const id = setTimeout(retry, pollMs);
    return () => clearTimeout(id);
  }, [state, tries, retry, pollMs, maxTries]);

  // Hide the "ready" message after a while.
  useEffect(() => {
    if (state !== 'ready') return undefined;
    setTries(0);
    const id = setTimeout(() => setState('hidden'), 10000);
    return () => clearTimeout(id);
  }, [state]);

  if (state === 'hidden') return null;

  const ready = state === 'ready';
  const gaveUp = state === 'gaveUp';
  return (
    <div role="status" aria-live="polite"
      className={`fixed inset-x-0 bottom-0 z-[90] border-t px-4 py-3 text-sm shadow-lg sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-md sm:rounded-xl sm:border ${ready ? 'border-green-200 bg-green-50 text-green-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
      <div className="flex items-start gap-3">
        {ready ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-hidden />
          : gaveUp ? <ServerCrash className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
            : <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-amber-600" aria-hidden />}
        <div className="flex-1">
          <p className="font-semibold">
            {ready ? 'The server is ready.' : gaveUp ? 'The server is not responding yet.' : 'The server is waking up…'}
          </p>
          <p className="mt-0.5 text-xs opacity-90">
            {ready ? 'If something did not load, reload the page.'
              : gaveUp ? 'Please try again in a minute.'
                : `The free hosting plan sleeps when idle, so the first visit can take up to a minute.${tries ? ` Checking again (attempt ${tries + 1})…` : ''}`}
          </p>
        </div>
        {ready ? (
          <button type="button" className="btn-secondary btn-sm" onClick={() => window.location.reload()}>Reload page</button>
        ) : (
          <button type="button" className="btn-secondary btn-sm" onClick={() => { if (gaveUp) setState('waking'); setTries(0); retry(); }} disabled={checking}>
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden /> Retry now
          </button>
        )}
      </div>
    </div>
  );
}
