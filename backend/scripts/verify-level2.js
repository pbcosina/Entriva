import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseEnv } from 'node:util';
import { createApp } from '../src/app.js';
import { connectFirebase } from '../src/config/firebase.js';
import { manilaDate } from '../src/domain/manila-time.js';
import { demoStaff } from './seed-data.js';

const firebase = connectFirebase();
const { db } = firebase;
const config = parseEnv(readFileSync(new URL('../../frontend/.env.local', import.meta.url), 'utf8'));
const requireWeb = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { initializeApp, deleteApp } = requireWeb('firebase/app');
const { getAuth, signInWithEmailAndPassword, signOut } = requireWeb('firebase/auth');
const client = initializeApp({ apiKey: config.VITE_FIREBASE_API_KEY, projectId: config.VITE_FIREBASE_PROJECT_ID });
const webAuth = getAuth(client);
const sent = [];
const server = createApp(firebase, {
  limits: { ticketLimit: 100, checkInLimit: 100 },
  notify: async (kind, _email, ticket) => {
    const persisted = await db.collection('registrations').doc(ticket.ticketCode).get();
    sent.push({ kind, code: ticket.ticketCode, status: persisted.get('status') });
    if (kind === 'promotion') throw new Error('Simulated provider failure');
  },
}).listen(0, '127.0.0.1');
const nonce = randomUUID();
const fixtures = new Set();
let step = 'authentication';

async function login(staff) {
  const { user } = await signInWithEmailAndPassword(webAuth, staff.email, process.env[staff.passwordVariable]);
  const token = await user.getIdToken();
  await signOut(webAuth);
  return token;
}

async function call(path, { token, body, method = body === undefined ? 'GET' : 'POST' } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
    headers, method, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status, disposition: response.headers.get('content-disposition'),
    data: response.headers.get('content-type')?.startsWith('text/csv')
      ? Buffer.from(await response.arrayBuffer()) : await response.json(),
  };
}

try {
  await once(server, 'listening');
  assert.equal(config.VITE_FIREBASE_PROJECT_ID, firebase.projectId);
  const [organizer, door] = [await login(demoStaff[0]), await login(demoStaff[1])];
  const manage = '/staff/manage/events';
  const event = {
    title: 'Level 2 verification ' + nonce, description: 'Temporary verification fixture.', venue: 'Cebu',
    date: manilaDate(), startTime: '00:00', endTime: '23:59', capacity: 1, status: 'draft',
  };

  step = 'event creation, validation and publication';
  assert.equal((await call(manage, { token: door })).status, 403);
  assert.equal((await call(manage, { token: door, body: event })).status, 403);
  assert.equal((await call(manage, { token: organizer, body: { ...event, startTime: '23:59' } })).data.fields.endTime, 'End time must be after start time.');
  assert.ok((await call(manage, { token: organizer, body: { ...event, capacity: 0 } })).data.fields.capacity);
  const draft = await call(manage, { token: organizer, body: event });
  assert.equal(draft.status, 201);
  const id = draft.data.id;
  fixtures.add(id);
  const staffEvent = '/staff/events/' + id;
  const manageEvent = manage + '/' + id;
  const publicEvent = '/events/' + id;
  assert.equal((await call(publicEvent)).status, 404);
  assert.ok(!(await call('/events')).data.events.some((row) => row.id === id));
  assert.equal((await call(manageEvent + '/status', { token: organizer, body: { status: 'published' } })).status, 200);
  assert.ok((await call('/events')).data.events.some((row) => row.id === id));
  assert.equal((await call(manageEvent, { token: door, method: 'PUT', body: event })).status, 403);
  const future = await call(manage, { token: organizer, body: {
    ...event, date: manilaDate(new Date(Date.now() + 86_400_000)), status: 'published',
  } });
  assert.equal(future.status, 201);
  fixtures.add(future.data.id);
  console.log('PASS draft visibility, publish, time/capacity validation and organizer access.');

  step = 'waitlist and event counter transactions';
  const people = Array.from({ length: 4 }, (_, index) => ({
    fullName: index === 0 ? '=Líly, "CSV"' : 'Phase 3 Attendee ' + index,
    email: nonce + '.' + index + '@entriva.example', mobile: '0900000000' + (index + 1),
  }));
  const register = (index) => call(publicEvent + '/registrations', { body: people[index] });
  const join = (index) => call(publicEvent + '/waitlist', { body: people[index] });
  const ticket = (code, index, cancel = false) => call('/tickets/' + (cancel ? 'cancel' : 'lookup'), {
    body: { ticketCode: code, email: people[index].email.toUpperCase() },
  });
  const check = (ticketCode) => call(staffEvent + '/check-in', { token: door, body: { ticketCode } });
  const count = () => call(staffEvent + '/check-in-count', { token: door });
  const promote = (expectedTicketCode) => call(staffEvent + '/waitlist/promote', { token: organizer, body: { expectedTicketCode } });
  assert.equal((await join(1)).status, 409);
  const admitted = (await register(0)).data.ticketCode;
  assert.equal((await register(3)).status, 409);
  const first = (await join(1)).data;
  const second = (await join(2)).data;
  assert.deepEqual([first.waitlistPosition, second.waitlistPosition], [1, 2]);
  assert.equal((await join(1)).status, 409);
  assert.equal((await ticket(second.ticketCode, 2)).data.waitlistPosition, 2);
  assert.equal((await check(first.ticketCode)).data.result, 'waitlisted');
  assert.equal((await promote(first.ticketCode)).status, 409);

  const cancelled = await Promise.all([ticket(admitted, 0, true), ticket(admitted, 0, true)]);
  assert.ok(cancelled.every(({ data }) => data.status === 'cancelled'));
  assert.equal((await ticket(admitted, 1, true)).status, 404);
  assert.equal((await call(publicEvent)).data.availableSpots, 1);
  assert.deepEqual((await count()).data, { registered: 0, checkedIn: 0 });
  assert.equal((await check(admitted)).data.result, 'cancelled');
  assert.equal((await ticket(first.ticketCode, 1)).data.status, 'waitlisted');
  assert.equal((await promote(second.ticketCode)).status, 409);
  const promotions = await Promise.all([promote(first.ticketCode), promote(first.ticketCode)]);
  assert.deepEqual(promotions.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(promotions.find(({ status }) => status === 200).data.ticketCode, first.ticketCode);
  assert.deepEqual(sent.filter(({ kind }) => kind === 'promotion'), [{ kind: 'promotion', code: first.ticketCode, status: 'confirmed' }]);
  assert.equal((await ticket(second.ticketCode, 2)).data.waitlistPosition, 1);
  assert.equal((await ticket(first.ticketCode, 1)).data.status, 'confirmed');
  assert.equal((await call(staffEvent + '/registrations/' + second.ticketCode + '/cancel', { token: door, body: {} })).status, 403);
  assert.equal((await call(staffEvent + '/registrations/' + second.ticketCode + '/cancel', { token: organizer, body: {} })).data.status, 'cancelled');
  assert.equal((await call(publicEvent)).data.availableSpots, 0);
  console.log('PASS waitlist positions, FIFO, explicit promotion, private cancellation, and retry-safe seat counts.');

  step = 'check-in, undo and historical record';
  const scanned = await check(first.ticketCode);
  assert.equal(scanned.data.result, 'checked_in');
  assert.equal((await ticket(first.ticketCode, 1, true)).status, 409);
  assert.equal((await call(staffEvent + '/registrations/' + first.ticketCode + '/cancel', { token: organizer, body: {} })).status, 409);
  assert.deepEqual((await count()).data, { registered: 1, checkedIn: 1 });
  const undoPayload = { ticketCode: first.ticketCode, checkedInAt: scanned.data.checkedInAt };
  assert.equal((await call(staffEvent + '/undo-check-in', { token: door, body: undoPayload })).status, 403);
  const undo = () => call(staffEvent + '/undo-check-in', { token: organizer, body: undoPayload });
  const undone = await Promise.all([undo(), undo()]);
  assert.deepEqual(undone.map(({ status }) => status).sort(), [200, 409]);
  assert.deepEqual((await count()).data, { registered: 1, checkedIn: 0 });
  const history = await db.collection('registrations').doc(first.ticketCode).collection('undo_history').get();
  assert.equal(history.size, 1);
  assert.equal(history.docs[0].get('undoneBy'), demoStaff[0].uid);
  assert.equal(history.docs[0].get('previousCheckedInBy'), demoStaff[1].uid);
  assert.equal(history.docs[0].get('previousCheckedInAt').toDate().toISOString(), scanned.data.checkedInAt);
  assert.ok(history.docs[0].get('undoneAt'));
  assert.equal((await check(first.ticketCode)).data.result, 'checked_in');
  assert.equal((await undo()).status, 409);
  console.log('PASS check-in, checked-in cancellation rejection, organizer-only undo, history and recheck.');

  step = 'capacity edits, dashboard, CSV and closing';
  const edit = (capacity) => call(manageEvent, { token: organizer, method: 'PUT', body: { ...event, status: 'published', capacity } });
  assert.equal((await edit(2)).status, 200);
  const rejoined = await register(0);
  assert.equal(rejoined.status, 201);
  assert.notEqual(rejoined.data.ticketCode, admitted);
  assert.match((await edit(1)).data.fields.capacity, /at least 2/);
  assert.equal((await ticket(admitted, 0, true)).data.status, 'cancelled');
  assert.deepEqual((await count()).data, { registered: 2, checkedIn: 1 });
  const overview = await call('/staff/dashboard', { token: organizer });
  const metrics = overview.data.events.find((row) => row.id === id);
  const attendees = (await call(staffEvent + '/attendees', { token: organizer })).data;
  assert.equal(metrics.confirmed, attendees.attendees.filter((row) => row.status === 'confirmed').length);
  assert.equal(metrics.cancelled, 2);
  assert.equal(metrics.waitlisted, 0);
  assert.equal(metrics.checkedIn, attendees.checkedIn);
  assert.equal(metrics.registered, attendees.registered);
  assert.equal(metrics.noShows, 1);
  assert.equal(overview.data.events.find((row) => row.id === future.data.id).noShows, null);
  assert.equal((await call('/staff/dashboard', { token: door })).status, 403);
  assert.equal((await call(staffEvent + '/attendees.csv', { token: door })).status, 403);
  const csv = await call(staffEvent + '/attendees.csv', { token: organizer });
  assert.equal(csv.status, 200);
  assert.deepEqual([...csv.data.subarray(0, 3)], [239, 187, 191]);
  assert.ok(csv.data.toString('utf8').includes(`"'=Líly, ""CSV"""`));
  assert.match(csv.disposition, /attachment.*attendees.*\.csv/);
  assert.equal((await call(manageEvent + '/status', { token: organizer, body: { status: 'closed' } })).status, 200);
  assert.equal((await register(3)).status, 409);
  assert.equal((await promote(null)).status, 409);
  assert.equal((await call(publicEvent)).status, 404);
  const entries = (await db.collection('audit_logs').where('eventId', '==', id).get()).docs.map((doc) => doc.data());
  for (const [action, count] of Object.entries({
    event_created: 1, event_published: 1, event_edited: 1, event_closed: 1,
    registration_cancelled: 2, waitlist_promoted: 1, checked_in: 2, check_in_undone: 1,
  })) assert.equal(entries.filter((entry) => entry.action === action).length, count);
  const attendeeCancellation = entries.find((entry) => entry.targetId === admitted);
  assert.equal(attendeeCancellation.actorType, 'attendee');
  assert.equal(attendeeCancellation.actorId, admitted);
  assert.equal(attendeeCancellation.actorRole, null);
  assert.ok(entries.every(({ createdAt }) => createdAt?.toDate()));
  assert.equal(sent.some(({ code }) => code === second.ticketCode), false);
  console.log('PASS capacity floor, re-registration, dashboard totals, organizer CSV and closed events.');
} catch (error) {
  console.error('Live Level 2 verification failed during ' + step + ' (' + (error.code || error.name) + ').');
  process.exitCode = 1;
} finally {
  try {
    for (const id of fixtures) {
      const ref = db.collection('events').doc(id);
      const event = await ref.get();
      assert.equal(event.get('title'), 'Level 2 verification ' + nonce);
      const rows = await db.collection('registrations').where('eventId', '==', id).get();
      const batch = db.batch();
      const remove = (snapshot) => batch.delete(snapshot.ref, { lastUpdateTime: snapshot.updateTime });
      for (const row of rows.docs) {
        (await row.ref.collection('undo_history').get()).docs.forEach(remove);
        remove(row);
      }
      for (const collection of ['waitlist', 'active_emails']) (await ref.collection(collection).get()).docs.forEach(remove);
      (await db.collection('audit_logs').where('eventId', '==', id).get()).docs.forEach(remove);
      remove(event);
      await batch.commit();
    }
    console.log('Temporary Level 2 verification records removed.');
  } finally {
    await deleteApp(client);
    await new Promise((resolve) => server.close(resolve));
  }
}
