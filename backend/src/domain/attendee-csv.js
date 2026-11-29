import { manilaDate } from './manila-time.js';

const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila', hour12: true,
});
const labels = { confirmed: 'Confirmed', checked_in: 'Checked in', waitlisted: 'Waitlisted', cancelled: 'Cancelled' };

function csvCell(value) {
  const text = String(value ?? '');
  // Preserve untrusted text when a spreadsheet interprets a cell as a formula.
  const dangerous = /^[\t\r\n]|^[\s\u0000-\u001f\u200b]*[=+\-@＝＋－＠]/u.test(text);
  return '"' + (dangerous ? "'" : '') + text.replaceAll('"', '""') + '"';
}

export function attendeeCsv({ event, attendees }) {
  const header = ['Full name', 'Email', 'Mobile number', 'Ticket code', 'Registered at (Cebu time)', 'Status', 'Checked in at (Cebu time)'];
  const rows = attendees.map((row) => [
    row.fullName, row.email, row.mobile, row.ticketCode, dateTime.format(new Date(row.registeredAt)),
    labels[row.status] || row.status, row.checkedInAt ? dateTime.format(new Date(row.checkedInAt)) : '',
  ]);
  const slug = event.title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  return {
    filename: (slug || 'event') + '-attendees-' + manilaDate(new Date(event.startsAt)) + '.csv',
    content: '\ufeff' + [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n',
  };
}
