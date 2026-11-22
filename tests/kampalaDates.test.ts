import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDate, kampalaDate, todayInKampala } from '../src/lib/format/date.ts';

test('uses the Kampala calendar before and after UTC midnight and at year end', (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: new Date('2026-11-21T21:30:00Z') });
  assert.equal(todayInKampala(), '2026-11-22');
  context.mock.timers.setTime(Date.parse('2026-11-22T00:30:00Z'));
  assert.equal(todayInKampala(), '2026-11-22');
  context.mock.timers.setTime(Date.parse('2026-12-31T22:00:00Z'));
  assert.equal(todayInKampala(), '2027-01-01');
});

test('preserves an API calendar date and converts actual instants', () => {
  assert.equal(kampalaDate('2026-11-21'), '2026-11-21');
  assert.equal(formatDate('2026-11-21'), '21 Nov 2026');
  assert.equal(kampalaDate('2026-11-21T21:30:00Z'), '2026-11-22');
  assert.equal(kampalaDate(null), '');
});
