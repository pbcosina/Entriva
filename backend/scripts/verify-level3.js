import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseEnv } from 'node:util';
import { createApp } from '../src/app.js';
import { connectFirebase } from '../src/config/firebase.js';
import { demoStaff } from './seed-data.js';

const firebase = connectFirebase();
const { db, auth, projectId } = firebase;
const config = parseEnv(readFileSync(new URL('../../frontend/.env.local', import.meta.url), 'utf8'));
const requireWeb = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { initializeApp, deleteApp } = requireWeb('firebase/app');
const { getAuth, signInWithEmailAndPassword, signOut } = requireWeb('firebase/auth');
const client = initializeApp({ apiKey: config.VITE_FIREBASE_API_KEY, projectId: config.VITE_FIREBASE_PROJECT_ID });
const webAuth = getAuth(client);
const server = createApp(firebase, { notify: null, limits: { ticketLimit: 3, checkInLimit: 2 } }).listen(0, '127.0.0.1');
const temporaryUsername = 'phase4-verify-' + randomBytes(8).toString('hex');
const temporaryPassword = randomBytes(24).toString('base64url') + '!Aa1';
let uid;
let step = 'authentication';

async function login(email, password) {
  const { user } = await signInWithEmailAndPassword(webAuth, email, password);
  const token = await user.getIdToken();
  await signOut(webAuth);
  return token;
}

async function call(path, token, body, method = body === undefined ? 'GET' : 'POST') {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
    headers, method, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { code: response.status, retry: response.headers.get('retry-after'), body: await response.json() };
}

try {
  await once(server, 'listening');
  assert.equal(config.VITE_FIREBASE_PROJECT_ID, projectId);
  const [organizer, door] = [
    await login(demoStaff[0].email, process.env[demoStaff[0].passwordVariable]),
    await login(demoStaff[1].email, process.env[demoStaff[1].passwordVariable]),
  ];

  step = 'legacy preservation and attempt limits';
  const original = (await db.collection('registrations').where('fullName', '==', 'Marishka Tuazon').get()).docs[0];
  assert.ok(original, 'Expected the protected registration');
  const originalData = original.data();
  assert.match(originalData.ticketCode, /^ENT-[0-9A-F]{24}$/);
  const lookup = '/tickets/lookup';
  const originalProof = { ticketCode: originalData.ticketCode, email: originalData.email };
  assert.equal((await call(lookup, null, originalProof)).body.ticketCode, originalData.ticketCode);
  const missing = { ticketCode: 'not-a-ticket', email: 'temporary@entriva.example' };
  for (let i = 0; i < 2; i++) assert.deepEqual((await call(lookup, null, missing)).body, { message: 'Ticket not found' });
  const blocked = await call('/tickets/cancel', null, missing);
  assert.equal(blocked.code, 429);
  assert.ok(Number(blocked.retry) > 0);
  assert.match(blocked.body.message, /Try again in/);

  const scan = '/staff/events/entriva-throttle-verification/check-in';
  const fake = { ticketCode: 'ENT-000001' };
  assert.equal((await call(scan, null, fake)).code, 401);
  for (let i = 0; i < 2; i++) assert.equal((await call(scan, organizer, fake)).body.result, 'invalid');
  assert.equal((await call(scan, organizer, fake)).code, 429);
  assert.equal((await call(scan, door, fake)).code, 200);
  assert.equal((await call(scan, door, fake)).code, 200);
  assert.equal((await call(scan, door, fake)).code, 429);
  assert.deepEqual((await original.ref.get()).data(), originalData);
  console.log('PASS legacy lookup, unchanged protected registration, shared public quota and independent staff quotas.');

  step = 'private routes and staff management';
  const accounts = '/staff/manage/accounts';
  const create = { name: 'Temporary Level 3 Staff', username: temporaryUsername, password: temporaryPassword, role: 'door_staff' };
  assert.equal((await call(accounts)).code, 401);
  assert.equal((await call(accounts, door)).code, 403);
  assert.equal((await call(accounts, door, create)).code, 403);
  assert.equal((await call('/staff/audit', door)).code, 403);
  assert.equal((await call('/staff/audit', organizer)).code, 200);
  const provisioned = await call(accounts, organizer, create);
  assert.equal(provisioned.code, 201);
  uid = provisioned.body.uid;
  assert.ok(uid);
  assert.equal(provisioned.body.password, undefined);
  assert.equal((await call(accounts, organizer, create)).code, 409);
  const token = await login(provisioned.body.email, temporaryPassword);
  const ref = db.collection('staff_users').doc(uid);
  const profile = await ref.get();
  assert.equal(profile.get('password'), undefined);
  assert.equal(profile.get('passwordHash'), undefined);
  assert.equal((await call('/staff/me', token)).body.role, 'door_staff');
  assert.equal((await call(accounts + '/' + uid, token, { role: 'organizer', status: 'active' }, 'PUT')).code, 403);

  const update = (role, status) => call(accounts + '/' + uid, organizer, { role, status }, 'PUT');
  assert.equal((await update('organizer', 'active')).body.role, 'organizer');
  assert.equal((await call('/staff/audit', token)).code, 200);
  assert.equal((await update('organizer', 'inactive')).body.status, 'inactive');
  assert.equal((await call('/staff/me', token)).code, 403);
  assert.equal((await update('door_staff', 'active')).body.role, 'door_staff');
  assert.equal((await call('/staff/me', token)).code, 200);
  assert.equal((await update('door_staff', 'active')).code, 200);
  const logs = (await db.collection('audit_logs').where('targetId', '==', uid).get()).docs.map((doc) => doc.data());
  assert.equal(logs.filter((log) => log.action === 'staff_created').length, 1);
  assert.equal(logs.filter((log) => log.action === 'staff_permissions_changed').length, 3);
  assert.ok(logs.every((log) => log.actorId === demoStaff[0].uid && log.actorRole === 'organizer' && log.createdAt?.toDate()));
  assert.ok((await call(accounts, organizer)).body.accounts.some((item) => item.uid === uid));

  step = 'deployed Firestore rules';
  const direct = await fetch(
    'https://firestore.googleapis.com/v1/projects/' + projectId + '/databases/(default)/documents/staff_users/' + uid,
    { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) },
  );
  assert.equal(direct.status, 403);
  console.log('PASS staff provisioning, role changes, deactivation/reactivation, audit attribution, and direct Firestore denial.');
} catch (error) {
  console.error('Live Level 3 verification failed during ' + step + ' (' + (error.code || error.name) + ').');
  process.exitCode = 1;
} finally {
  try {
    if (uid) {
      const ref = db.collection('staff_users').doc(uid);
      const profile = await ref.get();
      assert.equal(profile.get('username'), temporaryUsername);
      const records = await db.collection('audit_logs').where('targetId', '==', uid).get();
      const batch = db.batch();
      batch.delete(ref, { lastUpdateTime: profile.updateTime });
      for (const record of records.docs) batch.delete(record.ref, { lastUpdateTime: record.updateTime });
      await batch.commit();
      await auth.deleteUser(uid);
      console.log('Temporary staff verification identity and records removed.');
    }
  } finally {
    await deleteApp(client);
    await new Promise((resolve) => server.close(resolve));
  }
}
