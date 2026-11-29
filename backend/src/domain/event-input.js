import { Timestamp } from 'firebase-admin/firestore';
import { manilaEventInstant } from './manila-time.js';
import { cleanText } from './validation.js';
import { HttpError } from '../middleware/http.js';

const statuses = ['draft', 'published', 'closed'];

export function eventStatus(value) {
  if (!statuses.includes(value)) throw new HttpError(400, 'Choose an event status.', { status: 'Choose Draft, Published, or Closed.' });
  return value;
}

export function parseEvent(body) {
  const fields = {};
  const values = {};
  for (const [key, label, limit] of [['title', 'a title', 120], ['description', 'a description', 2500], ['venue', 'a venue', 160]]) {
    const value = cleanText(body?.[key]);
    values[key] = value;
    if (!value) fields[key] = 'Enter ' + label + '.';
    else if (value.length > limit) fields[key] = 'Use ' + limit + ' characters or fewer.';
  }
  const date = cleanText(body?.date);
  const [startTime, endTime] = ['startTime', 'endTime'].map((field) => cleanText(body?.[field]));
  try { manilaEventInstant(date, '00:00'); } catch { fields.date = 'Enter a valid event date.'; }
  const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!validTime.test(startTime)) fields.startTime = 'Enter a valid start time.';
  if (!validTime.test(endTime)) fields.endTime = 'Enter a valid end time.';
  else if (!fields.startTime && endTime <= startTime) fields.endTime = 'End time must be after start time.';

  const capacity = body?.capacity;
  if ((!['number', 'string'].includes(typeof capacity)) || !/^\d+$/.test(String(capacity)) ||
      !Number.isSafeInteger(Number(capacity)) || Number(capacity) < 1) {
    fields.capacity = 'Capacity must be a whole number of at least 1.';
  }
  if (!statuses.includes(body?.status)) fields.status = 'Choose Draft, Published, or Closed.';
  if (Object.keys(fields).length) throw new HttpError(400, 'Check the highlighted fields.', fields);
  return {
    ...values, capacity: Number(capacity), status: body.status,
    startsAt: Timestamp.fromDate(manilaEventInstant(date, startTime)),
    endsAt: Timestamp.fromDate(manilaEventInstant(date, endTime)),
  };
}
