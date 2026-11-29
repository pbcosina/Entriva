import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseEnv } from 'node:util';
import { Timestamp } from 'firebase-admin/firestore';
import { createApp } from '../src/app.js';
import { connectFirebase } from '../src/config/firebase.js';
import { manilaDate, manilaEventInstant } from '../src/domain/manila-time.js';
import { createTicketCode } from '../src/domain/registration-keys.js';

const firebase = connectFirebase();
const { db } = firebase;
const nonce = randomUUID();
const today = manilaDate();
const yesterday = manilaDate(new Date(Date.now() - 86_400_000));
const tomorrow = manilaDate(new Date(Date.now() + 86_400_000));
const ids = Object.fromEntries(['today', 'future', 'past', 'closed', 'draft'].map((key) => [key, 'entriva-level1-check-' + nonce + '-' + key]));
const config = parseEnv(readFileSync(new URL('../../frontend/.env.local', import.meta.url), 'utf8'));
const requireWeb = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { initializeApp, deleteApp } = requireWeb('firebase/app');
const { getAuth, signInWithEmailAndPassword, signOut } = requireWeb('firebase/auth');
const client = initializeApp({ apiKey: config.VITE_FIREBASE_API_KEY, projectId: config.VITE_FIREBASE_PROJECT_ID });
const clientAuth = getAuth(client);
const server = createApp(firebase).listen(0, '127.0.0.1');
let step = 'startup';
let fixturesCreated = false;

async function login(username, password) {
  const { user } = await signInWithEmailAndPassword(clientAuth, username + '@entriva.example', password);
  const token = await user.getIdToken();
  await signOut(clientAuth);
  return token;
}

async function call(path, { token, data } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
    method: data ? 'POST' : 'GET', headers, body: data ? JSON.stringify(data) : undefined,
  });
  return { code: response.status, body: await response.json(), cache: response.headers.get('cache-control') };
}

const signup = (id, data) => call('/events/' + id + '/registrations', { data });
const checkIn = (id, ticketCode, token) => call('/staff/events/' + id + '/check-in', { token, data: { ticketCode } });
const person = (index) => ({
  fullName: 'Entriva Verification ' + index,
  email: nonce + '.' + index + '@entriva.example',
  mobile: '09000000001',
});

try {
  await once(server, 'listening');
  step = 'fixtures and staff tokens';
  assert.equal(config.VITE_FIREBASE_PROJECT_ID, firebase.projectId);
  const organizer = await login('organizer', process.env.SEED_ORGANIZER_PASSWORD);
  const door = await login('door', process.env.SEED_DOOR_PASSWORD);
  const batch = db.batch();
  const now = Timestamp.now();
  const days = { today, future: tomorrow, past: yesterday, closed: tomorrow, draft: tomorrow };
  for (const [key, id] of Object.entries(ids)) {
    batch.create(db.collection('events').doc(id), {
      id, title: 'Entriva API verification', description: 'Temporary API integration test.', venue: 'Cebu',
      status: ['closed', 'draft'].includes(key) ? key : 'published',
      startsAt: Timestamp.fromDate(manilaEventInstant(days[key], '00:00')),
      endsAt: Timestamp.fromMillis(manilaEventInstant(days[key], '23:59').getTime() + 59_999),
      capacity: 1, registeredCount: 0, checkedInCount: 0, createdAt: now, updatedAt: now,
      verificationNonce: nonce,
    });
  }
  await batch.commit();
  fixturesCreated = true;
  step = 'public discovery, validation, and capacity';
  const events = (await call('/events')).body.events;
  assert.ok(events.some(({ id }) => id === ids.today));
  assert.ok(!events.some(({ id }) => [ids.past, ids.closed, ids.draft].includes(id)));
  assert.equal((await call('/events/' + ids.past)).body.availability, 'ended');
  assert.equal((await call('/events/' + ids.draft)).code, 404);
  assert.equal((await signup(ids.closed, person(1))).code, 409);
  assert.equal((await signup(ids.past, person(1))).code, 409);
  const validation = await signup(ids.today, { email: 'bad', mobile: '0912345678' });
  assert.equal(validation.code, 400);
  assert.deepEqual(Object.keys(validation.body.fields), ['fullName', 'email', 'mobile']);
  assert.ok((await signup(ids.today, { ...person(1), mobile: '08123456789' })).body.fields.mobile);
  const contenders = [person(2), person(3)];
  const racers = await Promise.all(contenders.map((data) => signup(ids.today, data)));
  assert.deepEqual(racers.map(({ code }) => code).sort(), [201, 409]);
  const index = racers.findIndex(({ code }) => code === 201);
  const { ticketCode, fullName } = racers[index].body;
  const { email } = contenders[index];
  assert.equal((await call('/events/' + ids.today)).body.availability, 'full');
  assert.equal((await signup(ids.today, person(4))).body.message, 'This event is full.');
  assert.ok((await signup(ids.today, { ...person(5), email: email.toUpperCase() })).body.fields.email);
  console.log('PASS public discovery, validation, normalized duplicates and last-seat capacity.');

  step = 'lookup privacy and staff permissions';
  const lookup = (code, address) => call('/tickets/lookup', { data: { ticketCode: code, email: address } });
  assert.equal((await lookup(ticketCode, email.toUpperCase())).body.ticketCode, ticketCode);
  for (const missing of [await lookup(createTicketCode(), email), await lookup(ticketCode, person(6).email)]) {
    assert.equal(missing.code, 404);
    assert.deepEqual(missing.body, { message: 'Ticket not found' });
    assert.equal(missing.cache, 'no-store');
  }
  assert.equal((await call('/staff/events')).code, 401);
  assert.equal((await call('/staff/events', { token: 'invalid' })).code, 401);
  assert.equal((await call('/staff/me', { token: organizer })).body.role, 'organizer');
  assert.equal((await call('/staff/me', { token: door })).body.role, 'door_staff');
  assert.equal((await call('/staff/events/' + ids.today + '/attendees', { token: door })).code, 403);
  assert.equal((await checkIn(ids.today, ticketCode)).code, 401);
  console.log('PASS lookup privacy, server token verification and staff route authorization.');

  step = 'check-in and attendee totals';
  const future = (await signup(ids.future, person(7))).body;
  assert.deepEqual((await checkIn(ids.today, future.ticketCode, organizer)).body, { result: 'invalid', reason: 'wrong_event' });
  assert.deepEqual((await checkIn(ids.today, createTicketCode(), organizer)).body, { result: 'invalid', reason: 'not_found' });
  assert.deepEqual((await checkIn(ids.today, 'bad-code', organizer)).body, { result: 'invalid', reason: 'format' });
  assert.deepEqual((await checkIn(ids.future, future.ticketCode, organizer)).body, { result: 'wrong_day', eventDay: tomorrow });
  const scans = await Promise.all([checkIn(ids.today, ticketCode, organizer), checkIn(ids.today, ticketCode, door)]);
  assert.deepEqual(scans.map(({ body }) => body.result).sort(), ['already_checked_in', 'checked_in']);
  assert.equal(scans.find(({ body }) => body.result === 'checked_in').body.fullName, fullName);
  assert.equal(scans[0].body.checkedInAt, scans[1].body.checkedInAt);
  const persisted = await db.collection('registrations').doc(ticketCode).get();
  assert.equal(persisted.get('checkedInBy'), scans[0].body.result === 'checked_in' ? 'entriva-demo-v1-organizer' : 'entriva-demo-v1-door');
  assert.equal(persisted.get('checkedInAt').toDate().toISOString(), scans[0].body.checkedInAt);
  const { body: listing } = await call('/staff/events/' + ids.today + '/attendees', { token: organizer });
  assert.deepEqual([listing.registered, listing.capacity, listing.checkedIn], [1, 1, 1]);
  assert.equal(listing.attendees[0].status, 'checked_in');
  console.log('PASS wrong-event/made-up/day checks, check-in race, attribution and attendee totals.');
} catch (error) {
  const code = /^[\w/-]+$/.test(String(error.code ?? '')) ? ' (' + error.code + ')' : '';
  console.error('Live verification failed at ' + step + code + '.');
  process.exitCode = 1;
} finally {
  try {
    if (fixturesCreated) {
      const batch = db.batch();
      for (const id of Object.values(ids)) {
        const eventRef = db.collection('events').doc(id);
        const event = await eventRef.get();
        assert.equal(event.get('verificationNonce'), nonce);
        const registrations = await db.collection('registrations').where('eventId', '==', id).get();
        const reservations = await eventRef.collection('active_emails').get();
        for (const doc of [...registrations.docs, ...reservations.docs, event]) {
          batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
        }
      }
      await batch.commit();
      console.log('Temporary verification records removed.');
    }
  } finally {
    await deleteApp(client);
    await new Promise((resolve) => server.close(resolve));
  }
}
