import { FieldValue } from 'firebase-admin/firestore';
import { isEventId } from '../domain/validation.js';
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
    return { entries: matches.slice(start, start + size).map(auditEntry), total: matches.length, page: current };
  }

  const ordered = logs.orderBy('createdAt', 'desc');
  const { count: total } = (await ordered.count().get()).data();
  const current = currentPage(total);
  const snapshot = total && await ordered.offset((current - 1) * size).limit(size).get();
  return { entries: snapshot ? snapshot.docs.map(auditEntry) : [], total, page: current };
}
