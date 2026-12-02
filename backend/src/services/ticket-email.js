import { frontendOrigins, setting } from '../config/env.js';
import { isEmail } from '../domain/validation.js';

const day = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'full' });
const time = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit', hour12: true,
});

export function ticketEmail(kind, email, ticket, from, origin) {
  const { fullName, ticketCode, event } = ticket;
  const starts = new Date(event.startsAt);
  const ends = new Date(event.endsAt);
  const startDay = day.format(starts);
  const endDay = day.format(ends);
  const startTime = time.format(starts).toUpperCase();
  const endTime = time.format(ends).toUpperCase();
  const promotion = kind === 'promotion';
  return {
    from: { email: from, name: 'Entriva' },
    to: [{ email }],
    subject: promotion ? 'Entriva · Your waitlist spot is confirmed' : 'Entriva · Your registration is confirmed',
    text: [
      'Hi ' + fullName + ',',
      promotion ? 'A spot opened up and your registration is now confirmed.' : 'Your registration is confirmed.',
      event.title,
      startDay,
      startTime + ' to ' + (startDay === endDay ? '' : endDay + ', ') + endTime + ' (Cebu time)',
      event.venue,
      'Ticket code: ' + ticketCode,
      'Open ' + new URL('/find-ticket', origin).href + ' and enter this code with the email you registered with.',
      'Show the QR ticket on your phone when you arrive.',
    ].join('\n\n'),
  };
}

export function createTicketMailer(fetcher = fetch) {
  const token = setting('MAILTRAP_API_TOKEN');
  const inbox = setting('MAILTRAP_INBOX_ID');
  if (!token && !inbox) return null;
  const from = setting('MAILTRAP_FROM_EMAIL') || 'tickets@entriva.example';
  if (!token || !/^\d+$/.test(inbox || '') || !isEmail(from)) {
    console.warn('Entriva ticket email is disabled because its sandbox settings are incomplete or invalid.');
    return null;
  }
  const origin = frontendOrigins[0];
  return async (kind, email, ticket) => {
    const response = await fetcher('https://sandbox.api.mailtrap.io/api/send/' + inbox, {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(ticketEmail(kind, email, ticket, from, origin)),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok || (await response.json()).success !== true) throw new Error('Sandbox rejected ticket email');
  };
}

export async function notifyCommittedTicket(notify, kind, email, ticket) {
  if (!notify) return;
  try {
    await notify(kind, email, ticket);
  } catch {
    console.warn('Entriva sandbox email failed for ' + kind + '. The ticket remains available in Find my ticket.');
  }
}
