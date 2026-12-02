import { FieldValue } from 'firebase-admin/firestore';
import { cleanText, isEventId } from '../domain/validation.js';
import { HttpError } from '../middleware/http.js';
import { staffActor, writeAudit } from './audit.js';

const roles = ['organizer', 'door_staff'];
const statuses = ['active', 'inactive'];

const isActiveOrganizer = (profile) => profile?.role === 'organizer' && profile.status === 'active';
export function removesLastOrganizer(before, after, activeOrganizers) {
  return isActiveOrganizer(before) && !isActiveOrganizer(after) && activeOrganizers <= 1;
}

function requireCurrentOrganizer(profile) {
  if (!isActiveOrganizer(profile)) throw new HttpError(403, 'This action is available to active organizers.');
}

function staffView(uid, { name, username, email, role, status }) {
  return { uid, name, username, email, role, status };
}

export async function listStaffAccounts(db) {
  const snapshot = await db.collection('staff_users').orderBy('username').get();
  return snapshot.docs.map((doc) => staffView(doc.id, doc.data()));
}

export async function createStaffAccount(db, auth, body, actor) {
  const name = cleanText(body?.name);
  const username = cleanText(body?.username).toLowerCase();
  const role = body?.role;
  const password = typeof body?.password === 'string' ? body.password : '';
  const bytes = Buffer.byteLength(password);
  const fields = {};
  if (!name || name.length > 100) fields.name = 'Enter a name up to 100 characters.';
  if (!/^[a-z0-9][a-z0-9._-]{0,39}$/.test(username) || username.endsWith('.') || username.includes('..')) {
    fields.username = 'Use up to 40 letters, numbers, dots, underscores, or hyphens, starting with a letter or number.';
  }
  if (!roles.includes(role)) fields.role = 'Choose Organizer or Door staff.';
  if (bytes < 16 || bytes > 72) fields.password = 'Use a temporary password between 16 and 72 bytes.';
  if (Object.keys(fields).length) throw new HttpError(400, 'Check the highlighted fields.', fields);

  const staff = db.collection('staff_users');
  const actorRef = staff.doc(actor.uid);
  requireCurrentOrganizer((await actorRef.get()).data());
  const email = username + '@entriva.example';
  let user;
  try {
    user = await auth.createUser({ email, password, displayName: name });
  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      throw new HttpError(409, 'This username is already in use.', { username: 'Choose another staff username.' });
    }
    if (error.code === 'auth/invalid-password') throw new HttpError(400, 'Choose a different temporary password.', { password: 'Use a password that meets the Firebase project policy.' });
    throw error;
  }

  const profileRef = staff.doc(user.uid);
  const profile = staffView(user.uid, { name, username, email, role, status: 'active' });
  const auditRef = {
    actor: staffActor(actor), action: 'staff_created', targetId: user.uid, details: { role, status: 'active' },
  };
  try {
    await db.runTransaction(async (transaction) => {
      requireCurrentOrganizer((await transaction.get(actorRef)).data());
      transaction.create(profileRef, { ...profile, id: user.uid, createdAt: FieldValue.serverTimestamp() });
      writeAudit(db, transaction, auditRef);
    });
  } catch (error) {
    // Auth and Firestore commit independently. Verify the profile before compensating.
    try {
      if ((await profileRef.get()).exists) return profile;
      await auth.deleteUser(user.uid);
    } catch {
      console.error('Entriva could not reconcile a new staff identity with its Firestore profile.');
    }
    throw error;
  }
  return profile;
}

export async function updateStaffAccount(db, uid, body, actor) {
  if (!isEventId(uid)) throw new HttpError(404, 'Staff account not found.');
  const { role, status } = body || {};
  const fields = {};
  if (!roles.includes(role)) fields.role = 'Choose Organizer or Door staff.';
  if (!statuses.includes(status)) fields.status = 'Choose Active or Inactive.';
  if (Object.keys(fields).length) throw new HttpError(400, 'Check the highlighted fields.', fields);

  const staff = db.collection('staff_users');
  return db.runTransaction(async (transaction) => {
    // All access edits read the organizer set before changing it.
    const organizers = await transaction.get(staff.where('role', '==', 'organizer'));
    const active = organizers.docs.filter((doc) => isActiveOrganizer(doc.data()));
    requireCurrentOrganizer(active.find((doc) => doc.id === actor.uid)?.data());
    const ref = staff.doc(uid);
    const existing = (await transaction.get(ref)).data();
    if (!existing) throw new HttpError(404, 'Staff account not found.');
    if (removesLastOrganizer(existing, { role, status }, active.length)) {
      throw new HttpError(409, 'Keep at least one active organizer. Activate or assign another organizer first.');
    }
    if (existing.role === role && existing.status === status) return staffView(uid, existing);
    transaction.update(ref, { role, status, updatedAt: FieldValue.serverTimestamp() });
    writeAudit(db, transaction, {
      actor: staffActor(actor), action: 'staff_permissions_changed', targetId: uid,
      details: { previousRole: existing.role, previousStatus: existing.status, role, status },
    });
    return staffView(uid, { ...existing, role, status });
  });
}
