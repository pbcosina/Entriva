import { FieldValue } from 'firebase-admin/firestore';
import { cleanText, isEventId, isTicketCode } from '../domain/validation.js';
import { HttpError } from '../middleware/http.js';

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

export async function listAuditPage(db, { page, pageSize = '10', action = '', eventId = '' }) {
  if (typeof page !== 'string' || !/^[1-9]\d{0,8}$/.test(page) ||
      !['10', '25', '50'].includes(pageSize) ||
      typeof action !== 'string' || (action && !/^[a-z_]{1,50}$/.test(action)) ||
      typeof eventId !== 'string' || (eventId && !isEventId(eventId))) {
    throw new HttpError(400, 'Invalid audit log filters or pagination.');
  }
  const size = Number(pageSize);
  const currentPage = (total) => Math.min(Number(page), Math.max(1, Math.ceil(total / size)));
  const logs = db.collection('audit_logs');

  if (action || eventId) {
    // Use an existing single-field index, then combine filters and order the matches.
    const snapshot = await (eventId ? logs.where('eventId', '==', eventId) : logs.where('action', '==', action)).get();
    const matches = snapshot.docs.filter((doc) => doc.get('createdAt') && (!action || doc.get('action') === action))
      .sort((a, b) => {
        const first = a.get('createdAt');
        const second = b.get('createdAt');
        return second.seconds - first.seconds || second.nanoseconds - first.nanoseconds || (a.id < b.id ? 1 : -1);
      });
    const current = currentPage(matches.length);
    const start = (current - 1) * size;
    return { entries: await withDisplayNames(db, matches.slice(start, start + size)), total: matches.length, page: current };
  }

  const ordered = logs.orderBy('createdAt', 'desc');
  const { count: total } = (await ordered.count().get()).data();
  const current = currentPage(total);
  const snapshot = total && await ordered.offset((current - 1) * size).limit(size).get();
  return { entries: snapshot ? await withDisplayNames(db, snapshot.docs) : [], total, page: current };
}
