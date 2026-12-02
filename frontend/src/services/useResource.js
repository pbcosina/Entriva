import { useEffect, useState } from 'react';
import { request } from './api.js';

export function useResource(path, user, refreshMs = 0) {
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let timer;
    async function fetchData() {
      try {
        const data = await request(path, { user, signal: controller.signal });
        if (!controller.signal.aborted) setResponse({ path, user, attempt, data });
      } catch (error) {
        if (!controller.signal.aborted) setResponse({ path, user, attempt, error });
      } finally {
        if (refreshMs && !controller.signal.aborted) timer = setTimeout(fetchData, refreshMs);
      }
    }
    fetchData();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [path, user, attempt, refreshMs]);

  const sameResource = response && response.path === path && response.user === user;
  const current = sameResource && response.attempt === attempt;
  return {
    data: sameResource ? response.data : null,
    previousData: !sameResource && response?.user === user ? response?.data : null,
    error: current ? response.error : null,
    loading: Boolean(path && !current && !(sameResource && response.data)),
    retry: () => setAttempt((value) => value + 1),
  };
}
