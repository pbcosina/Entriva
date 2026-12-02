import assert from 'node:assert/strict';
import test from 'node:test';
import { Timestamp } from 'firebase-admin/firestore';
import { parseRegistration, isEventId, isTicketCode } from '../src/domain/validation.js';
import { availability } from '../src/services/events.js';
import { createTicketCode } from '../src/domain/registration-keys.js';

test('registration reports missing and invalid fields and normalizes valid input', () => {
  assert.deepEqual(Object.keys(parseRegistration(null).fields), ['fullName', 'email', 'mobile']);
  assert.deepEqual(Object.keys(parseRegistration({
    fullName: 'Sample Attendee', email: 'invalid', mobile: '0912345678',
  }).fields), ['email', 'mobile']);
  assert.ok(parseRegistration({ mobile: '08123456789' }).fields.mobile);
  assert.deepEqual(parseRegistration({
    fullName: ' Sample Attendee ', email: ' EXAMPLE@Entriva.Example ', mobile: '09123456789',
  }), {
    values: { fullName: 'Sample Attendee', email: 'example@entriva.example', mobile: '09123456789' },
    fields: {},
  });
});

test('availability closes at the end instant and counts occupied spots', () => {
  const endsAt = Timestamp.fromDate(new Date('2026-11-30T15:59:00Z'));
  const beforeEnd = new Date('2026-11-30T15:58:59Z');
  const row = { capacity: 1, registeredCount: 0, status: 'published', endsAt };
  assert.equal(availability(row, beforeEnd), 'open');
  assert.equal(availability({ ...row, registeredCount: 1 }, beforeEnd), 'full');
  assert.equal(availability({ ...row, status: 'closed' }, beforeEnd), 'closed');
  assert.equal(availability(row, endsAt.toDate()), 'ended');
});

test('the event and ticket key validators reject path separators and edited codes', () => {
  assert.equal(isEventId('entriva-demo-v1-cebu-dev-meetup-2026-11-29'), true);
  assert.equal(isEventId('events/other'), false);
  const code = createTicketCode();
  assert.equal(isTicketCode(code), true);
  assert.match(code, /^ENT-[0-9A-F]{32}$/);
  assert.equal(isTicketCode('ENT-' + 'A'.repeat(24)), true);
  assert.equal(isTicketCode(code + '/anything'), false);
  assert.equal(isTicketCode('ENT-000001'), false);
});
