import { eventInputTimes } from './dates.js';

export const defaultDateFilter = { fromDate: '', toDate: '', fromTime: '', toTime: '', order: 'desc' };

export function hasDateWindow({ fromDate, toDate, fromTime, toTime }) {
  return Boolean(fromDate || toDate || fromTime || toTime);
}

export function matchesDateWindow(instant, { fromDate, toDate, fromTime, toTime }) {
  const { date, time } = eventInputTimes(instant);
  const first = fromDate || toDate;
  const last = toDate || fromDate;
  return (!first || date >= first && date <= last) && (!fromTime || time >= fromTime) && (!toTime || time <= toTime);
}
