import assert from 'node:assert/strict';
import test from 'node:test';
import { makeSeedEvents, demoStaff, legacyDemoName, seedTag } from '../scripts/seed-data.js';
import { manilaDate, manilaEventInstant } from '../src/domain/manila-time.js';
import { activeEmailId } from '../src/domain/registration-keys.js';

test('Manila calendar date changes at 16:00 UTC and invalid dates are rejected', () => {
  assert.equal(manilaDate(new Date('2026-12-03T15:59:59Z')), '2026-12-03');
  assert.equal(manilaDate(new Date('2026-12-03T16:00:00Z')), '2026-12-04');
  assert.equal(manilaEventInstant('2026-12-04', '18:00').toISOString(), '2026-12-04T10:00:00.000Z');
  assert.throws(() => manilaEventInstant('2026-02-30', '18:00'), /valid date/);
});

test('seed has a 30-seat Cebu meetup and a full event with unique fictional registrants', () => {
  const day = '2026-12-04';
  const [meetup, full, practice] = makeSeedEvents(day);
  assert.equal(meetup.event.title, 'Cebu Dev Meetup 2026');
  assert.equal(meetup.event.venue, 'Ayala Center Cebu, Function Room 2');
  assert.equal(meetup.event.capacity, 30);
  assert.equal(full.event.title, 'Cebu Cosplay Social 2026');
  assert.equal(meetup.event.registeredCount, 0);
  assert.equal(full.event.registeredCount, full.event.capacity);
  assert.equal(full.registrations.length, full.event.capacity);
  assert.equal(makeSeedEvents(day)[1].event.id, full.event.id);
  assert.notEqual(makeSeedEvents('2026-12-03')[1].event.id, full.event.id);
  assert.equal(new Set(full.registrations.map((row) => row.ticketCode)).size, full.event.capacity);
  for (const registration of full.registrations) {
    assert.equal(registration.eventId, full.event.id);
    assert.equal(registration.status, 'confirmed');
    assert.match(registration.email, /@entriva\.example$/);
    assert.match(registration.mobile, /^09\d{9}$/);
    assert.match(registration.ticketCode, /^ENT-[0-9A-F]{24}$/);
  }
  assert.deepEqual(demoStaff.map(({ role }) => role), ['organizer', 'door_staff']);
  assert.equal(activeEmailId(' Person@entriva.example '), activeEmailId('person@entriva.example'));
  const all = [...full.registrations, ...practice.registrations];
  assert.equal(new Set(all.map(({ fullName }) => fullName.split(' ')[0])).size, 8);
  assert.equal(new Set(all.map(({ email }) => email)).size, 8);
  assert.equal(new Set(all.map(({ mobile }) => mobile)).size, 8);
  assert.deepEqual(practice.registrations.filter(({ status }) => status === 'waitlisted').map(({ waitlistSequence }) => waitlistSequence), [1, 2, 3]);
  assert.equal(practice.event.waitlistedCount, 3);
  assert.equal(practice.event.registeredCount, practice.event.capacity);
});

test('legacy personalization is confined to original seed identities', () => {
  const row = { seedTag, eventId: seedTag + '-cebu-cosplay-social-2026-11-29', fullName: 'Entriva Demo Attendee 1',
    email: 'demo.attendee1@entriva.example', mobile: '09000000001' };
  assert.equal(legacyDemoName(row), 'Lily Villacorta');
  assert.equal(legacyDemoName({ ...row, fullName: 'Marishka Tuazon' }), null);
  assert.equal(legacyDemoName({ ...row, eventId: 'real-event' }), null);
  assert.equal(legacyDemoName({ ...row, email: 'different@entriva.example' }), null);
});
