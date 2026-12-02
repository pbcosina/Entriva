import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultDateFilter, matchesDateWindow } from '../src/services/dateFilters.js';

test('schedule filters use Cebu dates and match a single date across UTC midnight', () => {
  const singleDay = { ...defaultDateFilter, fromDate: '2026-12-01' };
  assert.equal(matchesDateWindow('2026-11-30T15:59:59Z', singleDay), false);
  assert.equal(matchesDateWindow('2026-11-30T16:00:00Z', singleDay), true);
  assert.equal(matchesDateWindow('2026-12-01T15:59:59Z', singleDay), true);
  assert.equal(matchesDateWindow('2026-12-01T16:00:00Z', singleDay), false);
});

test('schedule filters apply the inclusive local minute window to each date', () => {
  const filters = { ...defaultDateFilter, fromDate: '2026-12-01', toDate: '2026-12-02', fromTime: '09:15', toTime: '09:25' };
  assert.equal(matchesDateWindow('2026-12-01T01:14:59Z', filters), false);
  assert.equal(matchesDateWindow('2026-12-01T01:15:00Z', filters), true);
  assert.equal(matchesDateWindow('2026-12-02T01:25:59Z', filters), true);
  assert.equal(matchesDateWindow('2026-12-02T01:26:00Z', filters), false);
  assert.equal(matchesDateWindow('2026-12-03T01:25:00Z', filters), false);
});
