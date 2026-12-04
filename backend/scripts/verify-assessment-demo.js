import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { attendeeCsv } from '../src/domain/attendee-csv.js';
import { activeEmailId } from '../src/domain/registration-keys.js';
import { isTicketCode } from '../src/domain/validation.js';
import { availability, dashboardEvents, listManagedEvents, listPublicEvents } from '../src/services/events.js';
import { checkIn, findTicket, listAttendees } from '../src/services/registrations.js';
import { seedTag } from './assessment-demo-data.js';

const reference = new URL('../../.env.assessment-demo-tickets.tsv', import.meta.url);

export async function captureExisting(db) {
  const collections = ['events', 'registrations', 'staff_users', 'audit_logs'];
  const snapshots = await Promise.all(collections.map((name) => db.collection(name).get()));
  return new Map(snapshots.flatMap(({ docs }) => docs.map(({ ref, updateTime }) => [ref.path, updateTime])));
}

export async function verifyAssessmentDemo(db, fixtures, created, before) {
  const publicEvents = await listPublicEvents(db);
  const managed = await listManagedEvents(db);
  const dashboard = await dashboardEvents(db);
  const referenceRows = [['Attendee name', 'Event name', 'Event date (Manila)', 'Email address', 'Ticket code',
    'Registration status', 'Waitlist position', 'Recommended testing scenario']];
  const readOnlyDb = {
    collection: db.collection.bind(db),
    runTransaction: (callback) => db.runTransaction(callback, { readOnly: true }),
  };

  for (const { date, event, registrations } of fixtures) {
    const { id, title, status, capacity, registeredCount, waitlistedCount, cancelledCount } = event;
    const attendeeView = await listAttendees(db, id);
    const { attendees } = attendeeView;
    if (created.has(id)) {
      const eventRef = db.collection('events').doc(id);
      const snapshot = (await eventRef.get()).data();
      for (const key of ['registeredCount', 'checkedInCount', 'waitlistedCount', 'cancelledCount', 'lastWaitlistSequence']) {
        assert.equal(snapshot[key], event[key]);
      }
      const managing = managed.find((item) => item.id === id);
      assert.deepEqual(managing, {
        id, title, description: event.description, venue: event.venue,
        startsAt: event.startsAt.toDate().toISOString(), endsAt: event.endsAt.toDate().toISOString(),
        status, capacity, registeredCount,
      });
      const publicEvent = publicEvents.find((item) => item.id === id);
      const current = availability(event, new Date());
      const visible = status === 'published' && current !== 'ended';
      assert.equal(Boolean(publicEvent), visible);
      const stats = dashboard.find((item) => item.id === id);
      assert.equal(Boolean(stats), visible);
      if (visible) {
        assert.equal(publicEvent.availableSpots, capacity - registeredCount);
        assert.equal(publicEvent.availability, current);
        assert.deepEqual([stats.confirmed, stats.waitlisted, stats.cancelled, stats.checkedIn],
          [registeredCount, waitlistedCount, cancelledCount, 0]);
      }

      assert.equal(attendees.length, registrations.length);
      const actual = new Map(attendees.map((row) => [row.ticketCode, row]));
      const active = await eventRef.collection('active_emails').get();
      const reservations = new Map(active.docs.map((doc) => [doc.id, doc.get('registrationId')]));
      const queue = await eventRef.collection('waitlist').get();
      assert.equal(reservations.size, registeredCount + waitlistedCount);
      assert.equal(queue.size, waitlistedCount);
      for (const row of registrations) {
        assert.ok(isTicketCode(row.ticketCode));
        assert.deepEqual(actual.get(row.ticketCode), {
          fullName: row.fullName, email: row.email, mobile: row.mobile, ticketCode: row.ticketCode,
          status: row.status, registeredAt: row.registeredAt.toDate().toISOString(),
          checkedInAt: null, waitlistPosition: row.waitlistSequence ?? null,
        });
        assert.equal(reservations.get(activeEmailId(row.email)), row.status === 'cancelled' ? undefined : row.ticketCode);
      }
      const csv = attendeeCsv(attendeeView);
      assert.equal(csv.content.trimEnd().split('\r\n').length, registrations.length + 1);
      assert.ok(csv.filename.endsWith(`-attendees-${date}.csv`));
      assert.ok(registrations.every(({ ticketCode }) => csv.content.includes(`"${ticketCode}"`)));
    }

    if (date > '2026-12-04') continue;
    const seeded = await db.collection('registrations').where('eventId', '==', id).get();
    const seedTickets = new Set(seeded.docs.filter((doc) => doc.get('seedTag') === seedTag).map((doc) => doc.id));
    const examples = attendees.filter(({ ticketCode }) => seedTickets.has(ticketCode));
    const confirmed = examples.find((row) => row.status === 'confirmed');
    const cancelled = examples.find((row) => row.status === 'cancelled');
    const head = examples.find((row) => row.waitlistPosition === 1);
    const scenarios = [[confirmed, waitlistedCount ? 'Cancel to free a seat and promote the first waitlisted attendee' :
      'Retrieve or download the ticket, then check in, retry, and undo on the event date'],
    [head, 'Verify rejection while waitlisted, then promote after a seat opens'],
    [cancelled, 'Retrieve cancelled status and verify admission rejection']];
    for (const [row, scenario] of scenarios) {
      if (!row) continue;
      const { fullName, email, ticketCode, status: registrationStatus, waitlistPosition } = row;
      const ticket = await findTicket(db, { email, ticketCode });
      assert.equal(ticket.status, registrationStatus);
      if (registrationStatus !== 'confirmed') {
        assert.equal((await checkIn(readOnlyDb, id, ticketCode)).result, registrationStatus);
      }
      if (registrationStatus === 'waitlisted') assert.equal(ticket.waitlistPosition, waitlistPosition);
      referenceRows.push([fullName, title, date, email, ticketCode, registrationStatus, waitlistPosition ?? '', scenario]);
    }
  }

  if (before) {
    const after = await captureExisting(db);
    const changed = [...before].filter(([path, version]) => !after.get(path)?.isEqual(version)).length;
    assert.equal(changed, 0, `${changed} preexisting documents changed during execution.`);
    console.log(`Verified ${before.size} preexisting event, registration, staff, and audit document versions.`);
  }
  try {
    await writeFile(reference, '\ufeff' + referenceRows.map((row) => row.join('\t')).join('\r\n') + '\r\n', { flag: 'wx' });
    console.log(`Private ticket reference: ${fileURLToPath(reference)}`);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('The ignored private ticket reference already exists and was kept.');
  }
  if (created.size) console.log('Post-write event, attendee, inventory, ticket, and CSV verification passed.');
}
