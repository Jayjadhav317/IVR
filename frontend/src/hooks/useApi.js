import { useCallback, useEffect, useState } from 'react';
import { getJson } from '../services/api.js';

/**
 * Loads an API path and reloads whenever it changes. The previous data stays
 * available while loading, so tables do not flicker between pages.
 * With refreshMs, it also reloads quietly at that interval while the page is visible.
 */
export function useApi(path, { refreshMs } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;

    async function load({ quiet }) {
      if (busy) return;
      busy = true;
      try {
        const data = await getJson(path, { signal });
        if (!signal.aborted) setState({ data, error: null, loading: false });
      } catch (err) {
        // A failed background refresh keeps what is already on screen.
        if (!signal.aborted && !quiet) setState({ data: null, error: err.message, loading: false });
      } finally {
        busy = false;
      }
    }
    const refresh = () => {
      if (!document.hidden) load({ quiet: true });
    };

    setState((prev) => ({ ...prev, error: null, loading: true }));
    load({ quiet: false });

    const timer = refreshMs && setInterval(refresh, refreshMs);
    if (refreshMs) document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [path, attempt, refreshMs]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
