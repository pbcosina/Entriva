import { Timestamp } from 'firebase-admin/firestore';
import { connectFirebase } from '../src/config/firebase.js';
import { localConfig } from '../src/config/env.js';
import { manilaDate } from '../src/domain/manila-time.js';
import { activeEmailId } from '../src/domain/registration-keys.js';
import { demoStaff, legacyDemoName, makeSeedEvents, seedTag } from './seed-data.js';

async function ensureStaff(db, auth, staff) {
  const { uid, email, name, username, role, passwordVariable } = staff;
  const profileRef = db.collection('staff_users').doc(uid);
  let user;
  let created = false;
  try {
    user = await auth.getUser(uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    // Check for an unrelated profile before creating an Auth record.
    const profile = await profileRef.get();
    if (profile.exists && profile.get('seedTag') !== seedTag) throw new Error('Existing staff profile collision.');
    try {
      user = await auth.createUser({ uid, email, displayName: name, password: seedSetting(passwordVariable) });
      created = true;
    } catch (creationError) {
      if (!['auth/uid-already-exists', 'auth/email-already-exists'].includes(creationError.code)) throw creationError;
      user = await auth.getUser(uid);
    }
  }
  if (user.email !== email || user.displayName !== name || user.disabled) {
    throw new Error('Existing demo Auth account differs from the intended seed account.');
  }

  await db.runTransaction(async (transaction) => {
    const profile = await transaction.get(profileRef);
    if (profile.exists) {
      const data = profile.data();
      if (data.seedTag !== seedTag || data.email !== email || data.role !== role ||
          data.username !== username || data.status !== 'active') {
        throw new Error('Existing demo staff profile differs from the intended seed profile.');
      }
      return;
    }
    transaction.create(profileRef, {
      id: uid, uid, name, username, email, role, status: 'active', createdAt: Timestamp.now(), seedTag,
    });
  });
  return created;
}

async function ensureEvent(db, { event, registrations }) {
  const eventRef = db.collection('events').doc(event.id);
  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(eventRef);
    if (existing.exists) {
      if (existing.get('seedTag') !== seedTag) throw new Error('Existing event ID collides with the seed.');
      return false;
    }

    transaction.create(eventRef, event);
    for (const registration of registrations) {
      const registrationRef = db.collection('registrations').doc(registration.id);
      const emailRef = eventRef.collection('active_emails').doc(activeEmailId(registration.email));
      transaction.create(registrationRef, registration);
      transaction.create(emailRef, { registrationId: registration.id });
      if (registration.status === 'waitlisted') {
        transaction.create(eventRef.collection('waitlist').doc(registration.id), { sequence: registration.waitlistSequence });
      }
    }
    return true;
  });
}

let step = 'seed configuration';
const seedSetting = (key) => process.env[key] || localConfig[key];
try {
  for (const { passwordVariable } of demoStaff) {
    const passwordLength = Buffer.byteLength(seedSetting(passwordVariable) || '');
    if (passwordLength < 16 || passwordLength > 72) {
      throw new Error(`Set ${passwordVariable} to a password between 16 and 72 bytes.`);
    }
  }
  const day = seedSetting('SEED_EVENT_DATE') || manilaDate();
  const fixtures = makeSeedEvents(day);
  const { db, auth } = connectFirebase();

  step = 'demo staff';
  for (const staff of demoStaff) {
    const created = await ensureStaff(db, auth, staff);
    console.log(`Demo ${staff.username}: ${created ? 'created' : 'already present'}.`);
  }
  step = 'demo events';
  for (const fixture of fixtures) {
    const created = await ensureEvent(db, fixture);
    console.log(`${fixture.event.title} (${day}, Manila): ${created ? 'created' : 'already present'}.`);
  }

  step = 'personalizing legacy seed names';
  const legacy = await db.collection('registrations').where('seedTag', '==', seedTag).get();
  let personalized = 0;
  for (const row of legacy.docs) {
    if (!legacyDemoName(row.data())) continue;
    personalized += await db.runTransaction(async (transaction) => {
      const current = await transaction.get(row.ref);
      const fullName = current.exists && legacyDemoName(current.data());
      if (!fullName) return 0;
      transaction.update(row.ref, { fullName });
      return 1;
    });
  }
  console.log(`Personalized ${personalized} legacy fixture names.`);
} catch (error) {
  // Auth and Firestore errors can contain account or request details.
  if (step === 'seed configuration' && error.message?.startsWith('Set SEED_')) {
    console.error(error.message);
  } else {
    const code = /^[\w/-]+$/.test(String(error.code ?? '')) ? ` (${error.code})` : '';
    console.error(`Seed failed during ${step}${code}. Check configuration and existing demo records.`);
  }
  process.exit(1);
}
