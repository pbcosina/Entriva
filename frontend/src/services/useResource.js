import { useEffect, useState } from 'react';
import { request } from './api.js';

export function useResource(path, user) {
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    request(path, { user, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResponse({ path, user, attempt, data });
      },
      (error) => {
        if (!controller.signal.aborted) setResponse({ path, user, attempt, error });
      },
    );
    return () => controller.abort();
  }, [path, user, attempt]);

  const current = response && response.path === path && response.user === user && response.attempt === attempt;
  return {
    data: current ? response.data : null,
    error: current ? response.error : null,
    loading: Boolean(path && !current),
    retry: () => setAttempt((value) => value + 1),
  };
}
