export function retryDeadline(header, data, now = Date.now()) {
  if (header && /^\d+$/.test(header)) return now + Number(header) * 1000;
  const date = header ? Date.parse(header) : NaN;
  if (Number.isFinite(date)) return date;
  const seconds = Number(data.retryAfter ?? data.message?.match(/\b(\d+) seconds?\b/i)?.[1]);
  return Number.isFinite(seconds) && seconds > 0 ? now + seconds * 1000 : 0;
}

export function formatCountdown(seconds) {
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
