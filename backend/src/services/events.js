import { Timestamp } from 'firebase-admin/firestore';
import { isEventId } from '../domain/validation.js';
import { eventStatus, parseEvent } from '../domain/event-input.js';
import { HttpError } from '../middleware/http.js';
import { staffActor, writeAudit } from './audit.js';

export function eventReference(db, id) {
  if (!isEventId(id)) throw new HttpError(404, 'Event not found.');
  return db.collection('events').doc(id);
}

export function eventDetails(snapshot) {
  const { title, venue, startsAt, endsAt } = snapshot.data();
  return {
    id: snapshot.id, title, venue,
    startsAt: startsAt.toDate().toISOString(),
    endsAt: endsAt.toDate().toISOString(),
  };
}

export function availability(event, now) {
  if (event.endsAt.toMillis() <= now.getTime()) return 'ended';
  if (event.status !== 'published') return 'closed';
  return event.registeredCount >= event.capacity ? 'full' : 'open';
}

function publicEvent(snapshot, now) {
  const { description, capacity, registeredCount } = snapshot.data();
  return {
    ...eventDetails(snapshot), description, capacity,
    availableSpots: Math.max(0, capacity - registeredCount),
    availability: availability(snapshot.data(), now),
  };
}

export async function listPublicEvents(db) {
  const now = new Date();
  const snapshot = await db.collection('events').where('endsAt', '>', Timestamp.fromDate(now)).get();
  return snapshot.docs
    .filter((event) => event.get('status') === 'published')
    .map((event) => publicEvent(event, now))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export async function getPublicEvent(db, id) {
  const snapshot = await eventReference(db, id).get();
  if (snapshot.get('status') !== 'published') throw new HttpError(404, 'Event not found.');
  return publicEvent(snapshot, new Date());
}

export async function listStaffEvents(db) {
  const snapshot = await db.collection('events').orderBy('startsAt', 'desc').get();
  return snapshot.docs.filter((event) => event.get('status') !== 'draft').map(eventDetails);
}

function managedEvent(snapshot) {
  const { status, description, capacity, registeredCount } = snapshot.data();
  return { ...eventDetails(snapshot), status, description, capacity, registeredCount };
}

async function readEvent(reader, ref) {
  const snapshot = await reader(ref);
  if (!snapshot.exists) throw new HttpError(404, 'Event not found.');
  return snapshot;
}

export async function listManagedEvents(db) {
  const snapshot = await db.collection('events').orderBy('startsAt', 'desc').get();
  return snapshot.docs.map(managedEvent);
}

export async function getManagedEvent(db, eventId) {
  return managedEvent(await readEvent((ref) => ref.get(), eventReference(db, eventId)));
}

export async function createEvent(db, body, staff) {
  const values = parseEvent(body);
  const ref = db.collection('events').doc();
  const now = Timestamp.now();
  const batch = db.batch();
  batch.create(ref, {
    id: ref.id, ...values, registeredCount: 0, checkedInCount: 0,
    waitlistedCount: 0, cancelledCount: 0, lastWaitlistSequence: 0,
    createdAt: now, updatedAt: now, createdBy: staff.uid,
  });
  const audit = { actor: staffActor(staff), targetId: ref.id, eventId: ref.id };
  writeAudit(db, batch, { ...audit, action: 'event_created', details: { status: values.status, capacity: values.capacity } });
  const statusAction = eventStatusAction(values.status);
  if (statusAction) writeAudit(db, batch, { ...audit, action: statusAction, details: { status: values.status } });
  await batch.commit();
  return { id: ref.id };
}

function eventStatusAction(status) {
  if (status === 'published') return 'event_published';
  if (status === 'closed') return 'event_closed';
  return null;
}

async function editEvent(db, eventId, values, staff, expectedStatus) {
  const ref = eventReference(db, eventId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await readEvent((event) => transaction.get(event), ref);
    if (expectedStatus !== undefined && snapshot.get('status') !== expectedStatus) {
      throw new HttpError(409, 'This event changed status. Review its current status and try again.');
    }
    const registered = snapshot.get('registeredCount');
    if ('capacity' in values && values.capacity < registered) {
      throw new HttpError(409, 'Capacity is below the number of active registrations.', {
        capacity: 'Capacity must be at least ' + registered + ' for the current registrations.',
      });
    }
    const change = { ...values, updatedAt: Timestamp.now() };
    for (const key of ['startsAt', 'endsAt']) {
      if (values[key] && Math.floor(values[key].toMillis() / 60_000) === Math.floor(snapshot.get(key).toMillis() / 60_000)) {
        change[key] = snapshot.get(key);
      }
    }
    const fields = Object.keys(values)
      .filter((key) => change[key] !== snapshot.get(key) && !change[key]?.isEqual?.(snapshot.get(key)));
    if (!fields.length) return;
    transaction.update(ref, change);
    const audit = { actor: staffActor(staff), targetId: ref.id, eventId: ref.id };
    const statusAction = fields.includes('status') && eventStatusAction(values.status);
    if (!statusAction || fields.length > 1) {
      writeAudit(db, transaction, { ...audit, action: 'event_edited', details: { fields } });
    }
    if (statusAction) {
      writeAudit(db, transaction, { ...audit, action: statusAction, details: { previousStatus: snapshot.get('status'), status: values.status } });
    }
  });
  return { id: ref.id };
}

export const updateEvent = (db, eventId, body, staff) => editEvent(db, eventId, parseEvent(body), staff);
export const updateEventStatus = (db, eventId, status, staff, expectedStatus) => editEvent(
  db, eventId, { status: eventStatus(status) }, staff,
  expectedStatus === undefined ? undefined : eventStatus(expectedStatus),
);

function eventCounts(snapshot) {
  const { capacity, registeredCount, checkedInCount, waitlistedCount = 0, cancelledCount = 0 } = snapshot.data();
  return {
    capacity, registered: registeredCount, checkedIn: checkedInCount,
    confirmed: registeredCount - checkedInCount, waitlisted: waitlistedCount, cancelled: cancelledCount,
  };
}

export async function checkInCount(db, eventId) {
  const event = await readEvent((ref) => ref.get(), eventReference(db, eventId));
  if (event.get('status') === 'draft') throw new HttpError(404, 'Event not found.');
  const { registered, checkedIn } = eventCounts(event);
  return { registered, checkedIn };
}

export async function dashboardEvents(db) {
  const now = Timestamp.now();
  const events = await db.collection('events').where('endsAt', '>', now).get();
  return events.docs.filter((event) => ['published', 'closed'].includes(event.get('status'))).map((event) => {
    const counts = eventCounts(event);
    return {
      ...eventDetails(event), ...counts,
      noShows: event.get('startsAt').toMillis() <= now.toMillis() ? counts.confirmed : null,
    };
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
