import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { cleanText, isEventId, isTicketCode } from '../domain/validation.js';
import { manilaEventInstant } from '../domain/manila-time.js';
import { HttpError } from '../middleware/http.js';

const manilaClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dayMs = 86_400_000;

function auditDateBounds(fromDate, toDate) {
  if (!fromDate && !toDate) return null;
  try {
    const start = manilaEventInstant(fromDate || toDate, '00:00');
    const end = manilaEventInstant(toDate || fromDate, '00:00');
    if (end >= start) return [Timestamp.fromDate(start), Timestamp.fromMillis(end.getTime() + dayMs)];
  } catch {
    // The organizer receives the same validation error for malformed or reversed dates.
  }
  throw new HttpError(400, 'Enter a valid audit date range.');
}

export function staffActor({ uid, role }) {
  return { actorId: uid, actorType: 'staff', actorRole: role };
}

export function writeAudit(db, writer, { actor, action, targetId, eventId = null, details = {} }) {
  const ref = db.collection('audit_logs').doc();
  writer.create(ref, { id: ref.id, ...actor, action, targetId, eventId, details, createdAt: FieldValue.serverTimestamp() });
}

export async function listAudit(db) {
  const snapshot = await db.collection('audit_logs').orderBy('createdAt', 'desc').limit(100).get();
  return snapshot.docs.map(auditEntry);
}

function auditEntry(doc) {
  const { createdAt, ...entry } = doc.data();
  return { ...entry, createdAt: createdAt.toDate().toISOString() };
}

function targetKind(entry) {
  if (entry.action === 'staff_created' || entry.action === 'staff_permissions_changed') return 'staff';
  if (entry.targetId !== entry.eventId && isTicketCode(entry.targetId)) return 'attendee';
  return null;
}

async function readNames(db, collection, field, ids) {
  if (!ids.size) return new Map();
  try {
    const reference = db.collection(collection);
    const snapshots = await db.getAll(...Array.from(ids, (id) => reference.doc(id)), { fieldMask: [field] });
    return new Map(snapshots.map((doc) => [doc.id, cleanText(doc.get(field))]));
  } catch {
    // IDs still identify entries if the display-name lookup is unavailable.
    return new Map();
  }
}

async function withDisplayNames(db, docs) {
  const entries = docs.map(auditEntry);
  const staff = new Set();
  const attendees = new Set();
  for (const entry of entries) {
    if (entry.actorType === 'staff' && isEventId(entry.actorId)) staff.add(entry.actorId);
    if (entry.actorType === 'attendee' && isTicketCode(entry.actorId)) attendees.add(entry.actorId);
    const kind = targetKind(entry);
    if (kind === 'staff' && isEventId(entry.targetId)) staff.add(entry.targetId);
    if (kind === 'attendee') attendees.add(entry.targetId);
  }
  const [staffNames, attendeeNames] = await Promise.all([
    readNames(db, 'staff_users', 'name', staff),
    readNames(db, 'registrations', 'fullName', attendees),
  ]);
  const names = new Map([['staff', staffNames], ['attendee', attendeeNames]]);
  return entries.map((entry) => ({
    ...entry,
    actorName: names.get(entry.actorType)?.get(entry.actorId) || null,
    targetName: names.get(targetKind(entry))?.get(entry.targetId) || null,
  }));
}

export async function listAuditPage(db, {
  page, pageSize = '10', action = '', eventId = '', fromDate = '', toDate = '', fromTime = '', toTime = '', order = 'desc',
}) {
  if (typeof page !== 'string' || !/^[1-9]\d{0,8}$/.test(page) ||
      !['10', '25', '50'].includes(pageSize) ||
      typeof action !== 'string' || (action && !/^[a-z_]{1,50}$/.test(action)) ||
      typeof eventId !== 'string' || (eventId && !isEventId(eventId)) ||
      ![fromDate, toDate, fromTime, toTime].every((value) => typeof value === 'string') ||
      !['asc', 'desc'].includes(order)) {
    throw new HttpError(400, 'Invalid audit log filters or pagination.');
  }
  if ([fromTime, toTime].some((time) => time && !validTime.test(time)) || (fromTime && toTime && fromTime > toTime)) {
    throw new HttpError(400, 'Enter a valid audit time range.');
  }
  const bounds = auditDateBounds(fromDate, toDate);
  const size = Number(pageSize);
  const currentPage = (total) => Math.min(Number(page), Math.max(1, Math.ceil(total / size)));
  const logs = db.collection('audit_logs');
  const ordered = (bounds ? logs.where('createdAt', '>=', bounds[0]).where('createdAt', '<', bounds[1]) : logs)
    .orderBy('createdAt', order);

  if (action || eventId || fromTime || toTime) {
    // Reuse single-field indexes. A recurring time-of-day window is evaluated after the indexed query.
    const equality = !bounds && (eventId ? logs.where('eventId', '==', eventId) : action && logs.where('action', '==', action));
    const snapshot = await (equality || ordered).get();
    const matches = snapshot.docs.filter((doc) => {
      const stamp = doc.get('createdAt');
      if (!stamp || (action && doc.get('action') !== action) || (eventId && doc.get('eventId') !== eventId)) return false;
      if (!fromTime && !toTime) return true;
      const time = manilaClock.format(stamp.toDate());
      return (!fromTime || time >= fromTime) && (!toTime || time <= toTime);
    });
    if (equality) {
      const direction = order === 'asc' ? 1 : -1;
      matches.sort((a, b) => {
        const first = a.get('createdAt');
        const second = b.get('createdAt');
        return direction * (first.seconds - second.seconds || first.nanoseconds - second.nanoseconds || (a.id < b.id ? -1 : 1));
      });
    }
    const current = currentPage(matches.length);
    const start = (current - 1) * size;
    return { entries: await withDisplayNames(db, matches.slice(start, start + size)), total: matches.length, page: current };
  }

  const { count: total } = (await ordered.count().get()).data();
  const current = currentPage(total);
  const snapshot = total && await ordered.offset((current - 1) * size).limit(size).get();
  return { entries: snapshot ? await withDisplayNames(db, snapshot.docs) : [], total, page: current };
}
