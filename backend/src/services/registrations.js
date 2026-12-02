import { Timestamp } from 'firebase-admin/firestore';
import { manilaDate } from '../domain/manila-time.js';
import { activeEmailId, createTicketCode, normalizeEmail } from '../domain/registration-keys.js';
import { cleanText, isEmail, isTicketCode, parseRegistration } from '../domain/validation.js';
import { HttpError } from '../middleware/http.js';
import { availability, eventDetails, eventReference } from './events.js';
import { notifyCommittedTicket } from './ticket-email.js';
import { staffActor, writeAudit } from './audit.js';

function ticketView(event, registration, waitlistPosition) {
  const { ticketCode, fullName, status } = registration;
  return { event: eventDetails(event), ticketCode, fullName, status, waitlistPosition };
}

const waitlist = (eventRef) => eventRef.collection('waitlist');
const missingTicket = () => new HttpError(404, 'Ticket not found');

function credentials(body) {
  const ticketCode = cleanText(body?.ticketCode);
  const email = normalizeEmail(cleanText(body?.email));
  if (!isTicketCode(ticketCode) || !isEmail(email)) throw missingTicket();
  return { ticketCode, email };
}

export async function register(db, eventId, body, { waiting = false, notify } = {}) {
  const { values, fields } = parseRegistration(body);
  if (Object.keys(fields).length) throw new HttpError(400, 'Check the highlighted fields.', fields);
  const eventRef = eventReference(db, eventId);
  const emailRef = eventRef.collection('active_emails').doc(activeEmailId(values.email));

  const ticket = await db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    if (!event.exists || event.get('status') === 'draft') throw new HttpError(404, 'Event not found.');
    const now = Timestamp.now();
    const status = availability(event.data(), now.toDate());
    if (status === 'closed' || status === 'ended') {
      throw new HttpError(409, 'Registration is closed for this event.');
    }

    if ((await transaction.get(emailRef)).exists) {
      throw new HttpError(409, 'This email is already registered.', {
        email: 'This email is already registered for this event.',
      });
    }
    if (status === 'full' && !waiting) throw new HttpError(409, 'This event is full.');
    if (status === 'open' && waiting) throw new HttpError(409, 'A spot is available. Return to the event page to register.');

    // Check existence before issuing writes so a code collision can be retried safely.
    let registrationRef;
    do {
      registrationRef = db.collection('registrations').doc(createTicketCode());
    } while ((await transaction.get(registrationRef)).exists);
    const ticketCode = registrationRef.id;
    const sequence = waiting ? (event.get('lastWaitlistSequence') ?? 0) + 1 : null;
    const registration = {
      id: ticketCode, ticketCode, eventId, ...values, status: waiting ? 'waitlisted' : 'confirmed',
      registeredAt: now, checkedInAt: null, checkedInBy: null,
      ...(waiting ? { waitlistSequence: sequence } : {}),
    };
    transaction.create(registrationRef, registration);
    transaction.create(emailRef, { registrationId: ticketCode });
    if (waiting) {
      const position = (event.get('waitlistedCount') ?? 0) + 1;
      transaction.create(waitlist(eventRef).doc(ticketCode), { sequence });
      transaction.update(eventRef, { waitlistedCount: position, lastWaitlistSequence: sequence });
      return ticketView(event, registration, position);
    }
    transaction.update(eventRef, { registeredCount: event.get('registeredCount') + 1 });
    return ticketView(event, registration);
  });
  if (!waiting) await notifyCommittedTicket(notify, 'registration', values.email, ticket);
  return ticket;
}

export async function findTicket(db, body) {
  const { ticketCode, email } = credentials(body);
  return db.runTransaction(async (transaction) => {
    const registration = (await transaction.get(db.collection('registrations').doc(ticketCode))).data();
    if (!registration || registration.email !== email) throw missingTicket();
    const ref = eventReference(db, registration.eventId);
    const event = await transaction.get(ref);
    if (!event.exists) throw missingTicket();
    if (registration.status !== 'waitlisted') return ticketView(event, registration);
    const ahead = await transaction.get(waitlist(ref).where('sequence', '<', registration.waitlistSequence).count());
    return ticketView(event, registration, ahead.data().count + 1);
  }, { readOnly: true });
}

export function cancelOwnTicket(db, body) {
  const { ticketCode, email } = credentials(body);
  return cancelRegistration(db, ticketCode, { email });
}

export async function cancelRegistration(db, ticketCode, { email, eventId, staff }) {
  if (!isTicketCode(ticketCode)) throw missingTicket();
  const ref = db.collection('registrations').doc(ticketCode);
  // Locate the event for public cancellation, then verify the credentials again in the transaction.
  if (!staff) {
    const current = (await ref.get()).data();
    if (!current || current.email !== email) throw missingTicket();
    eventId = current.eventId;
  }
  const eventRef = eventReference(db, eventId);
  return db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    const registration = (await transaction.get(ref)).data();
    if (!event.exists || !registration || registration.eventId !== eventId ||
        (!staff && registration.email !== email)) throw missingTicket();
    if (registration.status === 'cancelled') return ticketView(event, registration);
    if (registration.status === 'checked_in') throw new HttpError(409, 'Checked-in registrations cannot be cancelled.');
    if (!['confirmed', 'waitlisted'].includes(registration.status)) throw new HttpError(409, 'This registration cannot be cancelled.');

    const emailRef = eventRef.collection('active_emails').doc(activeEmailId(registration.email));
    const reservation = await transaction.get(emailRef);
    if (reservation.get('registrationId') !== ticketCode) throw new HttpError(409, 'This registration changed. Refresh the ticket or attendee list.');
    const cancelled = { status: 'cancelled', cancelledAt: Timestamp.now(), cancelledBy: staff?.uid ?? null };
    const counts = { cancelledCount: (event.get('cancelledCount') ?? 0) + 1 };
    if (registration.status === 'waitlisted') {
      counts.waitlistedCount = event.get('waitlistedCount') - 1;
      transaction.delete(waitlist(eventRef).doc(ticketCode));
    } else {
      counts.registeredCount = event.get('registeredCount') - 1;
    }
    transaction.update(ref, cancelled);
    transaction.delete(emailRef);
    transaction.update(eventRef, counts);
    writeAudit(db, transaction, {
      actor: staff ? staffActor(staff) : { actorId: ref.id, actorType: 'attendee', actorRole: null },
      action: 'registration_cancelled', targetId: ref.id, eventId,
      details: { previousStatus: registration.status, status: 'cancelled' },
    });
    return ticketView(event, { ...registration, ...cancelled });
  });
}

export async function promoteNext(db, eventId, expectedTicketCode, staff, notify) {
  const ref = eventReference(db, eventId);
  const promoted = await db.runTransaction(async (transaction) => {
    const event = await transaction.get(ref);
    if (!event.exists) throw new HttpError(404, 'Event not found.');
    const status = availability(event.data(), new Date());
    if (status === 'full') throw new HttpError(409, 'Free a spot before promoting someone from the waitlist.');
    if (status !== 'open') throw new HttpError(409, 'Promotion is available while registration is open.');
    const next = (await transaction.get(waitlist(ref).orderBy('sequence').limit(1))).docs[0];
    if (!next) throw new HttpError(409, 'The waitlist is empty.');
    if (expectedTicketCode != null && expectedTicketCode !== next.id) {
      throw new HttpError(409, 'The waitlist changed. Refresh the list and promote the person now first in line.');
    }
    const ticketRef = db.collection('registrations').doc(next.id);
    const ticket = (await transaction.get(ticketRef)).data();
    if (ticket?.status !== 'waitlisted' || ticket.eventId !== eventId) throw new HttpError(409, 'The waitlist changed. Refresh and try again.');
    const change = { status: 'confirmed', promotedAt: Timestamp.now(), promotedBy: staff.uid };
    transaction.update(ticketRef, change);
    transaction.delete(next.ref);
    transaction.update(ref, { registeredCount: event.get('registeredCount') + 1, waitlistedCount: event.get('waitlistedCount') - 1 });
    writeAudit(db, transaction, {
      actor: staffActor(staff), action: 'waitlist_promoted', targetId: ticketRef.id, eventId,
      details: { previousStatus: 'waitlisted', status: 'confirmed' },
    });
    return { ticket: ticketView(event, { ...ticket, ...change }), email: ticket.email };
  });
  await notifyCommittedTicket(notify, 'promotion', promoted.email, promoted.ticket);
  return promoted.ticket;
}

export async function checkIn(db, eventId, ticketCodeInput, staff) {
  const ticketCode = cleanText(ticketCodeInput);
  const invalid = (reason) => ({ result: 'invalid', reason });
  if (!isTicketCode(ticketCode)) return invalid('format');
  const eventRef = eventReference(db, eventId);
  const registrationRef = db.collection('registrations').doc(ticketCode);

  return db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    const registration = (await transaction.get(registrationRef)).data();
    if (!registration) return invalid('not_found');
    if (registration.eventId !== eventId || !event.exists) return invalid('wrong_event');
    if (registration.status === 'checked_in') {
      return { result: 'already_checked_in', checkedInAt: registration.checkedInAt.toDate().toISOString() };
    }
    if (['waitlisted', 'cancelled'].includes(registration.status)) return { result: registration.status };
    if (registration.status !== 'confirmed') return invalid('not_found');
    const now = Timestamp.now();
    if (manilaDate(event.get('startsAt').toDate()) !== manilaDate(now.toDate())) {
      return { result: 'wrong_day', eventDay: manilaDate(event.get('startsAt').toDate()) };
    }

    transaction.update(registrationRef, { status: 'checked_in', checkedInAt: now, checkedInBy: staff.uid });
    transaction.update(eventRef, { checkedInCount: event.get('checkedInCount') + 1 });
    writeAudit(db, transaction, {
      actor: staffActor(staff), action: 'checked_in', targetId: registrationRef.id, eventId,
      details: { previousStatus: 'confirmed', status: 'checked_in' },
    });
    return { result: 'checked_in', fullName: registration.fullName, checkedInAt: now.toDate().toISOString() };
  });
}

export async function undoCheckIn(db, eventId, body, staff) {
  const ticketCode = cleanText(body?.ticketCode);
  if (!isTicketCode(ticketCode)) throw missingTicket();
  const eventRef = eventReference(db, eventId);
  const ticketRef = db.collection('registrations').doc(ticketCode);
  const historyRef = ticketRef.collection('undo_history').doc();
  return db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    const registration = (await transaction.get(ticketRef)).data();
    if (!event.exists || !registration || registration.eventId !== eventId) throw missingTicket();
    if (registration.status !== 'checked_in') throw new HttpError(409, 'Only a checked-in ticket can be undone.');
    if (body?.checkedInAt !== undefined && body.checkedInAt !== registration.checkedInAt.toDate().toISOString()) {
      throw new HttpError(409, 'The check-in changed. Check the ticket again before undoing it.');
    }
    const undoneAt = Timestamp.now();
    transaction.create(historyRef, {
      undoneAt, undoneBy: staff.uid, eventId,
      previousCheckedInAt: registration.checkedInAt, previousCheckedInBy: registration.checkedInBy,
    });
    transaction.update(ticketRef, { status: 'confirmed', checkedInAt: null, checkedInBy: null });
    transaction.update(eventRef, { checkedInCount: event.get('checkedInCount') - 1 });
    writeAudit(db, transaction, {
      actor: staffActor(staff), action: 'check_in_undone', targetId: ticketRef.id, eventId,
      details: { previousStatus: 'checked_in', status: 'confirmed' },
    });
    return { result: 'undone' };
  });
}

export async function listAttendees(db, eventId) {
  const eventRef = eventReference(db, eventId);
  return db.runTransaction(async (transaction) => {
    const event = await transaction.get(eventRef);
    if (!event.exists) throw new HttpError(404, 'Event not found.');
    const registrations = await transaction.get(db.collection('registrations').where('eventId', '==', eventId));
    const queue = await transaction.get(waitlist(eventRef).orderBy('sequence'));
    const positions = new Map(queue.docs.map(({ id }, index) => [id, index + 1]));
    const attendees = registrations.docs.map((doc) => {
      const { fullName, email, mobile, ticketCode, registeredAt, status, checkedInAt } = doc.data();
      return {
        fullName, email, mobile, ticketCode, status,
        registeredAt: registeredAt.toDate().toISOString(),
        checkedInAt: checkedInAt?.toDate().toISOString() ?? null,
        waitlistPosition: positions.get(ticketCode) ?? null,
      };
    }).sort((a, b) => b.registeredAt.localeCompare(a.registeredAt) || a.fullName.localeCompare(b.fullName));

    const checkedIn = attendees.filter(({ status }) => status === 'checked_in').length;
    const registered = checkedIn + attendees.filter(({ status }) => status === 'confirmed').length;
    return {
      event: { ...eventDetails(event), availability: availability(event.data(), new Date()) },
      capacity: event.get('capacity'), registered, checkedIn, attendees,
    };
  }, { readOnly: true });
}
