const calendar = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function manilaDate(instant = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function manilaEventInstant(day, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error('Enter a valid date and time.');
  }
  const instant = new Date(`${day}T${time}:00+08:00`);
  if (!Number.isFinite(instant.getTime()) || manilaDate(instant) !== day) {
    throw new Error('Enter a valid date and time.');
  }
  return instant;
}
