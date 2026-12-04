import { pathToFileURL } from 'node:url';
import { Timestamp } from 'firebase-admin/firestore';
import { connectFirebase } from '../src/config/firebase.js';
import { manilaEventInstant } from '../src/domain/manila-time.js';
import { activeEmailId } from '../src/domain/registration-keys.js';
import { makeAssessmentDemo, seedTag } from './assessment-demo-data.js';
import { captureExisting, verifyAssessmentDemo } from './verify-assessment-demo.js';

const time = new Intl.DateTimeFormat('en-PH', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Manila',
});
const normalize = (text) => text?.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const canonicalTitle = (text) => normalize(text)?.replace(/ \(demo\)$/, '');

async function inspectEvent(db, { date, event }, read) {
  const events = db.collection('events');
  const ref = events.doc(event.id);
  const current = await read(ref);
  if (current.exists) {
    return current.get('seedTag') === seedTag ? 'preserve' : 'event ID is already in use';
  }

  const midnight = manilaEventInstant(date, '00:00').getTime();
  const sameDay = await read(events.where('startsAt', '>=', Timestamp.fromMillis(midnight))
    .where('startsAt', '<', Timestamp.fromMillis(midnight + 86_400_000)));
  if (sameDay.docs.some((doc) => canonicalTitle(doc.get('title')) === canonicalTitle(event.title))) {
    return 'another event has the same title on this date';
  }
  if (sameDay.docs.some((doc) => normalize(doc.get('venue')) === normalize(event.venue)
      && doc.get('startsAt').toMillis() < event.endsAt.toMillis()
      && doc.get('endsAt')?.toMillis() > event.startsAt.toMillis())) {
    return 'another event overlaps at the same venue';
  }
  const registrations = await read(db.collection('registrations').where('eventId', '==', event.id).limit(1));
  const activeEmails = await read(ref.collection('active_emails').limit(1));
  const waitlist = await read(ref.collection('waitlist').limit(1));
  return registrations.empty && activeEmails.empty && waitlist.empty ? 'create' : 'related records already exist';
}

export function createAssessmentEvent(db, fixture) {
  return db.runTransaction(async (transaction) => {
    const action = await inspectEvent(db, fixture, (ref) => transaction.get(ref));
    if (action === 'preserve') return false;
    if (action !== 'create') throw new Error(`Conflict for ${fixture.event.title}: ${action}.`);
    const { event, registrations } = fixture;
    const eventRef = db.collection('events').doc(event.id);
    transaction.create(eventRef, event);
    for (const registration of registrations) {
      const { id, email, status, waitlistSequence } = registration;
      transaction.create(db.collection('registrations').doc(id), registration);
      if (status !== 'cancelled') {
        transaction.create(eventRef.collection('active_emails').doc(activeEmailId(email)), { registrationId: id });
      }
      if (status === 'waitlisted') {
        transaction.create(eventRef.collection('waitlist').doc(id), { sequence: waitlistSequence });
      }
    }
    return true;
  });
}

function showPlan(fixtures, actions, now) {
  console.table(fixtures.map(({ date, event }, index) => ({
    Event: event.title, Date: date, 'Manila time': `${time.format(event.startsAt.toDate())} to ${time.format(event.endsAt.toDate())}`,
    Status: event.status, Capacity: event.capacity, Confirmed: event.registeredCount, Waitlisted: event.waitlistedCount,
    Cancelled: event.cancelledCount, Seats: event.capacity - event.registeredCount,
    Availability: event.status === 'draft' ? 'draft' : event.endsAt.toMillis() <= now.toMillis() ? 'ended' :
      event.registeredCount === event.capacity ? 'waitlist' : 'open',
    Action: actions[index],
  })));
  const targets = fixtures.filter((_, index) => actions[index] === 'create');
  const totals = targets.reduce((counts, { event }) => ({
    events: counts.events + 1, confirmed: counts.confirmed + event.registeredCount,
    waitlisted: counts.waitlisted + event.waitlistedCount, cancelled: counts.cancelled + event.cancelledCount,
  }), { events: 0, confirmed: 0, waitlisted: 0, cancelled: 0 });
  const { events, confirmed, waitlisted, cancelled } = totals;
  console.log(`Proposed creates: ${events} events, ${confirmed + waitlisted + cancelled} registrations (${confirmed} confirmed, ${waitlisted} waitlisted, ${cancelled} cancelled), ${confirmed + waitlisted} email reservations, ${waitlisted} queue entries.`);
}

async function main() {
  const [mode, projectFlag, expectedProject, ...extra] = process.argv.slice(2);
  if (!['--dry-run', '--apply', '--reference'].includes(mode) || projectFlag !== '--project' || !expectedProject || extra.length) {
    console.error('Usage: node backend/scripts/seed-assessment-demo.js [--dry-run | --apply | --reference] --project PROJECT_ID');
    process.exitCode = 1;
    return;
  }
  let db;
  let step = 'Firebase configuration';
  try {
    const firebase = connectFirebase();
    db = firebase.db;
    if (firebase.projectId !== expectedProject) throw new Error('Configured Firebase project does not match --project.');
    const now = Timestamp.now();
    const fixtures = makeAssessmentDemo(now);
    step = 'read-only preflight';
    const actions = await Promise.all(fixtures.map((fixture) => inspectEvent(db, fixture, (ref) => ref.get())));
    console.log(`Firebase project: ${firebase.projectId}, database: (default).`);
    showPlan(fixtures, actions, now);
    if (actions.some((action) => !['create', 'preserve'].includes(action))) throw new Error('Preflight detected conflicts.');
    if (mode === '--dry-run') return;
    if (mode === '--reference') {
      step = 'reading seeded ticket references';
      if (actions.some((action) => action !== 'preserve')) throw new Error('Run the approved seed before generating the reference.');
      await verifyAssessmentDemo(db, fixtures, new Set());
      return;
    }
    if (actions.every((action) => action === 'preserve')) {
      console.log('All 10 assessment events already exist. No writes were issued.');
      return;
    }
    step = 'capturing preexisting document versions';
    const before = await captureExisting(db);
    step = 'creating assessment events';
    const created = new Set();
    for (const fixture of fixtures.filter((_, index) => actions[index] === 'create')) {
      if (await createAssessmentEvent(db, fixture)) {
        created.add(fixture.event.id);
        console.log(`Created ${fixture.event.title}.`);
      }
    }
    step = 'post-write verification and private ticket reference';
    await verifyAssessmentDemo(db, fixtures, created, before);
  } catch (error) {
    const code = /^[\w/-]+$/.test(String(error.code ?? '')) ? ` (${error.code})` : '';
    console.error(`Assessment seed stopped during ${step}${code}.`);
    process.exitCode = 1;
  } finally {
    if (db) await db.terminate();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
