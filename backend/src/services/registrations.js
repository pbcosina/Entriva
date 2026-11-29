import { Timestamp } from 'firebase-admin/firestore';
import { manilaDate } from '../domain/manila-time.js';
import { activeEmailId, createTicketCode, normalizeEmail } from '../domain/registration-keys.js';
import { cleanText, isEmail, isTicketCode, parseRegistration } from '../domain/validation.js';
import { HttpError } from '../middleware/http.js';
import { availability, eventDetails, eventReference } from './events.js';

function ticketView(event, registration) {
  const { ticketCode, fullName, status } = registration;
  return { event: eventDetails(event), ticketCode, fullName, status };
}

export async function register(db, eventId, body) {
  const { values, fields } = parseRegistration(body);
  if (Object.keys(fields).length) throw new HttpError(400, 'Check the highlighted fields.', fields);
  const eventRef = eventReference(db, eventId);
  const emailRef = eventRef.collection('active_emails').doc(activeEmailId(values.email));

  return db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    if (!event.exists || event.get('status') === 'draft') throw new HttpError(404, 'Event not found.');
    const now = Timestamp.now();
    const status = availability(event.data(), now.toDate());
    if (status === 'closed' || status === 'ended') {
      throw new HttpError(409, 'Registration is closed for this event.');
    }

    if ((await transaction.get(emailRef)).exists) {
      throw new HttpError(409, 'This email is already registered. You can use Find My Ticket.', {
        email: 'This email is already registered for this event.',
      });
    }
    if (status === 'full') throw new HttpError(409, 'This event is full.');

    // Check existence before issuing writes so a code collision can be retried safely.
    let registrationRef;
    do {
      registrationRef = db.collection('registrations').doc(createTicketCode());
    } while ((await transaction.get(registrationRef)).exists);
    const ticketCode = registrationRef.id;
    const registration = {
      id: ticketCode, ticketCode, eventId, ...values, status: 'confirmed',
      registeredAt: now, checkedInAt: null, checkedInBy: null,
    };
    transaction.create(registrationRef, registration);
    transaction.create(emailRef, { registrationId: ticketCode });
    transaction.update(eventRef, { registeredCount: event.get('registeredCount') + 1 });
    return ticketView(event, registration);
  });
}

export async function findTicket(db, body) {
  const ticketCode = cleanText(body?.ticketCode);
  const email = normalizeEmail(cleanText(body?.email));
  const missing = () => new HttpError(404, 'Ticket not found');
  if (!isTicketCode(ticketCode) || !isEmail(email)) throw missing();

  const registration = (await db.collection('registrations').doc(ticketCode).get()).data();
  if (!registration || registration.email !== email) throw missing();
  const event = await eventReference(db, registration.eventId).get();
  if (!event.exists) throw missing();
  return ticketView(event, registration);
}

export async function checkIn(db, eventId, ticketCodeInput, staffUid) {
  const ticketCode = cleanText(ticketCodeInput);
  const invalid = { result: 'invalid' };
  if (!isTicketCode(ticketCode)) return invalid;
  const eventRef = eventReference(db, eventId);
  const registrationRef = db.collection('registrations').doc(ticketCode);

  return db.runTransaction(async (transaction) => {
    const registration = (await transaction.get(registrationRef)).data();
    if (!registration || registration.eventId !== eventId) return invalid;
    const event = await transaction.get(eventRef);
    if (!event.exists) return invalid;
    if (registration.status === 'checked_in') {
      return { result: 'already_checked_in', checkedInAt: registration.checkedInAt.toDate().toISOString() };
    }
    if (registration.status !== 'confirmed') return invalid;
    const now = Timestamp.now();
    if (manilaDate(event.get('startsAt').toDate()) !== manilaDate(now.toDate())) {
      return { result: 'wrong_day', eventDay: manilaDate(event.get('startsAt').toDate()) };
    }

    transaction.update(registrationRef, { status: 'checked_in', checkedInAt: now, checkedInBy: staffUid });
    transaction.update(eventRef, { checkedInCount: event.get('checkedInCount') + 1 });
    return { result: 'checked_in', fullName: registration.fullName, checkedInAt: now.toDate().toISOString() };
  });
}

export async function listAttendees(db, eventId) {
  const eventRef = eventReference(db, eventId);
  const event = await eventRef.get();
  if (!event.exists) throw new HttpError(404, 'Event not found.');
  const registrations = await db.collection('registrations').where('eventId', '==', eventId).get();
  const attendees = registrations.docs.map((doc) => {
    const { fullName, email, mobile, ticketCode, registeredAt, status, checkedInAt } = doc.data();
    return {
      fullName, email, mobile, ticketCode, status,
      registeredAt: registeredAt.toDate().toISOString(),
      checkedInAt: checkedInAt?.toDate().toISOString() ?? null,
    };
  }).sort((a, b) => b.registeredAt.localeCompare(a.registeredAt) || a.fullName.localeCompare(b.fullName));

  const checkedIn = attendees.filter(({ status }) => status === 'checked_in').length;
  const registered = checkedIn + attendees.filter(({ status }) => status === 'confirmed').length;
  return { event: eventDetails(event), capacity: event.get('capacity'), registered, checkedIn, attendees };
}
