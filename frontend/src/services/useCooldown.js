import { useEffect, useState } from 'react';

const prefix = 'entriva-retry-until:';
const updates = new EventTarget();
const deadlines = new Map();

function readDeadline(key) {
  if (!key) return 0;
  try {
    return Math.max(deadlines.get(key) || 0, Number(localStorage.getItem(key)) || 0);
  } catch {
    return deadlines.get(key) || 0;
  }
}

export function useCooldown(scope) {
  const key = scope ? prefix + scope : null;
  const remainingTime = () => Math.max(0, readDeadline(key) - Date.now());
  const [snapshot, setSnapshot] = useState(() => ({ key, seconds: Math.ceil(remainingTime() / 1000) }));

  useEffect(() => {
    if (!key) return;
    let timer;
    function tick() {
      clearTimeout(timer);
      const remaining = Math.max(0, readDeadline(key) - Date.now());
      const seconds = Math.ceil(remaining / 1000);
      setSnapshot((previous) => previous.key === key && previous.seconds === seconds ? previous : { key, seconds });
      if (remaining) timer = setTimeout(tick, remaining % 1000 || 1000);
    }
    function onStorage(event) {
      if (event.key === key || event.key === null) tick();
    }
    tick();
    updates.addEventListener(key, tick);
    window.addEventListener('storage', onStorage);
    return () => {
      clearTimeout(timer);
      updates.removeEventListener(key, tick);
      window.removeEventListener('storage', onStorage);
    };
  }, [key]);

  return {
    seconds: snapshot.key === key ? snapshot.seconds : Math.ceil(remainingTime() / 1000),
    blocked: () => remainingTime() > 0,
    handle(error) {
      if (!key || error.status !== 429 || !(error.retryAt > Date.now())) return false;
      const deadline = Math.max(readDeadline(key), error.retryAt);
      deadlines.set(key, deadline);
      try { localStorage.setItem(key, String(deadline)); } catch { /* In-memory fallback. */ }
      updates.dispatchEvent(new Event(key));
      return true;
    },
  };
}
