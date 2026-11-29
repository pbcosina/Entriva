import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEvent } from '../src/domain/event-input.js';
import { attendeeCsv } from '../src/domain/attendee-csv.js';

const eventForm = {
  title: 'Draft test', description: 'Temporary workshop.', venue: 'Cebu',
  date: '2026-12-04', startTime: '13:00', endTime: '13:30', capacity: '2', status: 'draft',
};

test('event input uses Manila time and rejects invalid dates, ranges and capacities', () => {
  const parsed = parseEvent(eventForm);
  assert.equal(parsed.startsAt.toDate().toISOString(), '2026-12-04T05:00:00.000Z');
  assert.equal(parsed.capacity, 2);
  for (const capacity of [0, -1, 0.5, true, '1.5', '0x02', '9007199254740992']) {
    assert.throws(() => parseEvent({ ...eventForm, capacity }), (error) => error.status === 400 && !!error.fields.capacity);
  }
  assert.throws(() => parseEvent({ ...eventForm, endTime: '12:00' }), (error) => !!error.fields.endTime);
  assert.throws(() => parseEvent({ ...eventForm, date: '2026-02-30' }), (error) => !!error.fields.date);
});

test('attendee CSV includes BOM, escaped Unicode, Cebu times and spreadsheet-safe cells', () => {
  const startsAt = '2026-12-04T05:00:00.000Z';
  const { content, filename } = attendeeCsv({
    event: { title: 'Cebu, "Meetup"', startsAt },
    attendees: [{
      fullName: '=Hello, "Líly"', email: 'sample@entriva.example', mobile: '09000000001',
      ticketCode: 'CODE', status: 'checked_in', registeredAt: startsAt, checkedInAt: startsAt,
    }],
  });
  assert.equal(content.charCodeAt(0), 0xfeff);
  assert.match(content, /"'=Hello, ""Líly""","sample@entriva.example","09000000001"/);
  assert.match(content, /1:00\s*PM/i);
  assert.match(content, /\r\n$/);
  assert.equal(filename, 'cebu-meetup-attendees-2026-12-04.csv');
});
