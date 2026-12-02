import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Timestamp } from 'firebase-admin/firestore';
import { createApp } from '../src/app.js';

function fixtures() {
  const event = { status: 'draft', registeredCount: 0 };
  let nextAuditId = 113;
  const logs = Array.from({ length: 112 }, (_, i) => ({
    id: String(i + 1),
    createdAt: Timestamp.fromMillis((i + 1) * 1000),
    eventId: i % 2 ? 'event-b' : 'event-a',
    action: i % 3 ? 'event_edited' : 'event_published',
  }));
  const snapshot = (row) => ({ id: row.id, data: () => row, get: (key) => row[key] });
  function logQuery(rows) {
    return {
      get: async () => ({ docs: rows.map(snapshot) }),
      orderBy: () => logQuery([...rows].sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())),
      count: () => ({ get: async () => ({ data: () => ({ count: rows.length }) }) }),
      offset: (offset) => logQuery(rows.slice(offset)),
      limit: (size) => logQuery(rows.slice(0, size)),
      where: (key, _operator, value) => logQuery(rows.filter((row) => row[key] === value)),
      doc: () => ({ id: String(nextAuditId++) }),
    };
  }
  return {
    event, logs,
    auth: { verifyIdToken: async (uid) => ({ uid }) },
    db: {
      collection(name) {
        if (name === 'audit_logs') return logQuery(logs);
        if (name === 'events') return { doc: () => ({}) };
        if (name === 'staff_users') return {
          doc: (uid) => ({ get: async () => snapshot({ status: 'active', role: uid }) }),
        };
        throw new Error('Unexpected collection ' + name);
      },
      async runTransaction(run) {
        return run({
          get: async () => ({ ...snapshot(event), exists: true }),
          update: (_ref, changes) => Object.assign(event, changes),
          create: (_ref, entry) => logs.push({ ...entry, createdAt: Timestamp.now() }),
        });
      },
    },
  };
}

async function serve(t, fixture) {
  const server = createApp(fixture, { notify: null, limits: { ticketLimit: 1 } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return (path, role, body) => fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
    headers: { ...(role && { Authorization: 'Bearer ' + role }), 'Content-Type': 'application/json' },
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  });
}

test('audit pages include older records, apply both filters and retain organizer-only access', async (t) => {
  const request = await serve(t, fixtures());
  const path = '/staff/audit';
  assert.equal((await request(path + '?page=1', 'door_staff')).status, 403);
  assert.equal((await request(path + '?page=1')).status, 401);
  assert.equal((await request(path + '?page=1&pageSize=1000', 'organizer')).status, 400);
  const legacy = await (await request(path, 'organizer')).json();
  assert.equal(legacy.entries.length, 100);
  const end = await (await request(path + '?page=40', 'organizer')).json();
  assert.equal(end.page, 12);
  assert.equal(end.total, 112);
  assert.deepEqual(end.entries.map(({ id }) => id), ['2', '1']);
  const filtered = await (await request(path + '?page=2&eventId=event-a&action=event_published', 'organizer')).json();
  assert.equal(filtered.total, 19);
  assert.equal(filtered.entries.length, 9);
  assert.equal(filtered.entries.at(-1).id, '1');
  assert.ok(filtered.entries.every(({ eventId, action }) => eventId === 'event-a' && action === 'event_published'));
});

test('paged audit resolves names only for referenced records and retains IDs and details', async (t) => {
  const fixture = fixtures();
  const ticketCode = 'ENT-0123456789ABCDEF0123456789ABCDEF';
  const details = { previousStatus: 'confirmed', status: 'checked_in' };
  fixture.logs.push(
    { id: 'self', createdAt: Timestamp.fromMillis(114_000), eventId: 'event-a', action: 'registration_cancelled',
      actorType: 'attendee', actorId: ticketCode, targetId: ticketCode },
    { id: 'staff', createdAt: Timestamp.fromMillis(113_000), eventId: 'event-a', action: 'checked_in',
      actorType: 'staff', actorId: 'staff-a', actorRole: 'door_staff', targetId: ticketCode, details },
    { id: 'missing', createdAt: Timestamp.fromMillis(115_000), eventId: null, action: 'staff_permissions_changed',
      actorType: 'staff', actorId: 'staff-a', actorRole: 'organizer', targetId: 'missing-staff' },
  );
  const originalCollection = fixture.db.collection;
  fixture.db.collection = (collection) => {
    if (collection === 'registrations') return { doc: (id) => ({ id }) };
    if (collection === 'staff_users') return {
      doc: (id) => ({ id, get: originalCollection(collection).doc(id).get }),
    };
    return originalCollection(collection);
  };
  const reads = new Map();
  fixture.db.getAll = async (...args) => {
    const { fieldMask } = args.pop();
    reads.set(fieldMask.join(','), args.map(({ id }) => id));
    const names = { 'staff-a': 'Jamie Organizer', [ticketCode]: 'Casey Attendee' };
    return args.map(({ id }) => ({ id, get: () => names[id] }));
  };
  const request = await serve(t, fixture);
  const response = await request('/staff/audit?page=1', 'organizer');
  const { entries } = await response.json();
  assert.deepEqual(reads.get('name'), ['staff-a', 'missing-staff']);
  assert.deepEqual(reads.get('fullName'), [ticketCode]);
  assert.equal(entries[0].targetName, null);
  assert.equal(entries[0].targetId, 'missing-staff');
  assert.equal(entries[1].actorName, 'Casey Attendee');
  assert.equal(entries[2].actorName, 'Jamie Organizer');
  assert.equal(entries[2].actorId, 'staff-a');
  assert.equal(entries[2].targetName, 'Casey Attendee');
  assert.equal(entries[2].targetId, ticketCode);
  assert.deepEqual(entries[2].details, details);
  fixture.db.getAll = async () => { throw new Error('Lookup unavailable'); };
  const fallback = await (await request('/staff/audit?page=1', 'organizer')).json();
  assert.equal(fallback.entries[2].actorName, null);
  assert.equal(fallback.entries[2].targetId, ticketCode);
});

test('organizer status changes guard against stale events and leave legacy requests supported', async (t) => {
  const fixture = fixtures();
  const request = await serve(t, fixture);
  const path = '/staff/manage/events/event-a/status';
  assert.equal((await request(path, 'door_staff', { status: 'published', expectedStatus: 'draft' })).status, 403);
  assert.equal((await request(path, 'organizer', { status: 'invalid', expectedStatus: 'draft' })).status, 400);
  assert.equal((await request(path, 'organizer', { status: 'published', expectedStatus: 'draft' })).status, 200);
  assert.equal((await request(path, 'organizer', { status: 'draft', expectedStatus: 'draft' })).status, 409);
  assert.equal(fixture.event.status, 'published');
  assert.equal((await request(path, 'organizer', { status: 'closed' })).status, 200);
  assert.equal(fixture.event.status, 'closed');
  assert.deepEqual(fixture.logs.slice(112).map(({ action }) => action), ['event_published', 'event_closed']);
});

test('ticket lookup and cancellation share a limiter that returns a Retry-After header', async (t) => {
  const request = await serve(t, fixtures());
  assert.equal((await request('/tickets/lookup', null, {})).status, 404);
  const response = await request('/tickets/cancel', null, {});
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get('Retry-After')) > 0);
});
