import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCountdown, retryDeadline } from '../src/services/retryAfter.js';
import { ticketFilename, ticketHasQr, ticketPdf } from '../src/services/ticketExport.js';

test('rate limit uses Retry-After seconds or date and falls back to the server duration', () => {
  const now = Date.parse('2026-12-02T00:00:00Z');
  assert.equal(retryDeadline('581', { retryAfter: 2 }, now), now + 581_000);
  assert.equal(retryDeadline('Wed, 02 Dec 2026 00:01:00 GMT', {}, now), now + 60_000);
  assert.equal(retryDeadline(null, { retryAfter: 15 }, now), now + 15_000);
  assert.equal(retryDeadline(null, { message: 'Too many ticket requests. Try again in 581 seconds.' }, now), now + 581_000);
  assert.equal(retryDeadline(null, { message: 'Try again later.' }, now), 0);
  assert.equal(formatCountdown(581), '09:41');
  assert.equal(formatCountdown(0), '00:00');
});

test('ticket exports keep the complete code and exclude QR codes for waitlisted or cancelled tickets', () => {
  const ticket = { ticketCode: 'ENT-0123456789ABCDEF0123456789ABCDEF', event: { title: 'Cebu Café / Meetup' } };
  assert.equal(ticketFilename(ticket, 'pdf'), 'Entriva-cebu-cafe-meetup-' + ticket.ticketCode + '.pdf');
  assert.equal(ticketHasQr({ status: 'confirmed' }), true);
  assert.equal(ticketHasQr({ status: 'checked_in' }), true);
  assert.equal(ticketHasQr({ status: 'waitlisted' }), false);
  assert.equal(ticketHasQr({ status: 'cancelled' }), false);
});

test('downloadable PDF writes byte-accurate offsets around its binary image stream', async () => {
  const image = Uint8Array.of(0xff, 0xd8, 0x80, 0x00, 0xff, 0xd9);
  const pdf = ticketPdf(image, 1200, 1840);
  const bytes = Buffer.from(await pdf.arrayBuffer());
  const document = bytes.toString('latin1');
  const xref = Number(document.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.type, 'application/pdf');
  assert.match(document, /^%PDF-1.4/);
  assert.match(document.slice(xref), /^xref\n0 6/);
  const objects = [...document.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)];
  objects.forEach(([, offset], index) => assert.equal(document.slice(Number(offset), Number(offset) + 7), (index + 1) + ' 0 obj'));
  const imageStart = document.indexOf('stream\n') + 7;
  assert.deepEqual(bytes.subarray(imageStart, imageStart + image.length), Buffer.from(image));
});
