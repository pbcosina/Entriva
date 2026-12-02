export const timeZone = 'Asia/Manila';
const date = new Intl.DateTimeFormat('en-PH', { dateStyle: 'full', timeZone });
const compactDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone });
const time = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone });
const editFormat = new Intl.DateTimeFormat('en', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export const formatDate = (value) => date.format(new Date(value));
export const formatCompactDate = (value) => compactDate.format(new Date(value));
export const formatTime = (value) => time.format(new Date(value)).toUpperCase();
export const formatDateTime = (value) => formatCompactDate(value) + ', ' + formatTime(value);

export function eventTime({ startsAt, endsAt }) {
  const sameDay = formatDate(startsAt) === formatDate(endsAt);
  return formatTime(startsAt) + ' – ' + (sameDay ? '' : formatCompactDate(endsAt) + ', ') + formatTime(endsAt);
}

export function eventInputTimes(value) {
  const { year, month, day, hour, minute } = Object.fromEntries(
    editFormat.formatToParts(new Date(value)).map(({ type, value }) => [type, value]),
  );
  return { date: [year, month, day].join('-'), time: [hour, minute].join(':') };
}
