export function createScanGate(clock = () => performance.now()) {
  let busy = false;
  let readyAt = 0;
  let previous = '';
  let seenAt = 0;

  return async function offer(code, submit) {
    const now = clock();
    if (code && code === previous) {
      seenAt = now;
      return;
    }
    if (now - seenAt >= 500) previous = '';
    if (!code || busy || now < readyAt) return;

    busy = true;
    previous = code;
    seenAt = now;
    try {
      if (await submit(code)) readyAt = clock() + 2000;
      else previous = '';
    } finally {
      busy = false;
    }
  };
}
