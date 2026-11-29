import { Timestamp } from 'firebase-admin/firestore';
import { isEventId } from '../domain/validation.js';
import { HttpError } from '../middleware/http.js';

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
