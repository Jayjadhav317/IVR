import { useCallback, useEffect, useState } from 'react';
import { getJson } from '../services/api.js';

/**
 * Loads an API path and reloads whenever it changes. The previous data stays
 * available while loading, so tables do not flicker between pages.
 */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, error: null, loading: true }));
    getJson(path, { signal: controller.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState({ data: null, error: err.message, loading: false });
        }
      });
    return () => controller.abort();
  }, [path, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
