import { FieldValue } from 'firebase-admin/firestore';

export function staffActor({ uid, role }) {
  return { actorId: uid, actorType: 'staff', actorRole: role };
}

export function writeAudit(db, writer, { actor, action, targetId, eventId = null, details = {} }) {
  const ref = db.collection('audit_logs').doc();
  writer.create(ref, { id: ref.id, ...actor, action, targetId, eventId, details, createdAt: FieldValue.serverTimestamp() });
}

export async function listAudit(db) {
  const snapshot = await db.collection('audit_logs').orderBy('createdAt', 'desc').limit(100).get();
  return snapshot.docs.map((doc) => {
    const { createdAt, ...entry } = doc.data();
    return { ...entry, createdAt: createdAt.toDate().toISOString() };
  });
}
