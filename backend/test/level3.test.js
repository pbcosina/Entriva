import assert from 'node:assert/strict';
import test from 'node:test';
import { ticketEmail } from '../src/services/ticket-email.js';
import { removesLastOrganizer } from '../src/services/staff-accounts.js';

test('registration and promotion email give Cebu time and verified lookup instructions', () => {
  const ticket = {
    fullName: 'Demo Attendee', ticketCode: 'ENT-' + 'A'.repeat(32),
    event: { title: 'Demo Event', venue: 'Cebu', startsAt: '2026-12-04T05:00:00Z', endsAt: '2026-12-04T06:00:00Z' },
  };
  const from = 'tickets@entriva.example';
  for (const kind of ['registration', 'promotion']) {
    const message = ticketEmail(kind, 'attendee@entriva.example', ticket, from, 'https://entriva.example');
    assert.equal(message.from.name, 'Entriva');
    assert.equal(message.to[0].email, 'attendee@entriva.example');
    assert.match(message.text, /1:00 PM to 2:00 PM \(Cebu time\)/);
    assert.ok(message.text.includes(ticket.ticketCode));
    assert.ok(message.text.includes('https://entriva.example/find-ticket and enter this code with the email'));
    assert.ok(message.text.includes(ticket.fullName));
  }
  assert.match(ticketEmail('promotion', 'attendee@entriva.example', ticket, from, 'https://entriva.example').subject, /waitlist/i);
});

test('permission changes keep at least one active organizer', () => {
  const organizer = { role: 'organizer', status: 'active' };
  const door = { role: 'door_staff', status: 'active' };
  assert.equal(removesLastOrganizer(organizer, door, 1), true);
  assert.equal(removesLastOrganizer(organizer, { ...organizer, status: 'inactive' }, 1), true);
  assert.equal(removesLastOrganizer(organizer, door, 2), false);
  assert.equal(removesLastOrganizer(organizer, organizer, 1), false);
  assert.equal(removesLastOrganizer(door, { ...door, status: 'inactive' }, 1), false);
});
