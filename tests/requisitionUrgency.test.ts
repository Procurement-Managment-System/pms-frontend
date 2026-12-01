import assert from 'node:assert/strict';
import test from 'node:test';
import {
  requisitionToday,
  requiredDateError,
  urgencyForDate,
} from '../src/utils/requisitionUrgency.ts';

const now = new Date('2026-11-23T10:00:00Z');
test('urgency includes today through day three, with day four normal', () => {
  for (const date of ['2026-11-23', '2026-11-24', '2026-11-26']) {
    assert.equal(urgencyForDate(date, now), 'emergency');
  }
  assert.equal(urgencyForDate('2026-11-27', now), 'normal');
});
test('dates use Kampala midnight, independently of the browser timezone', () => {
  assert.equal(requisitionToday(new Date('2026-11-23T21:01:00Z')), '2026-11-24');
  assert.equal(urgencyForDate('2026-11-27', new Date('2026-11-23T21:01:00Z')), 'emergency');
});
test('missing, impossible and past dates cannot be submitted or marked emergency', () => {
  for (const value of ['', '2026-11-22', '2026-02-30', 'wrong']) {
    assert.ok(requiredDateError(value, now));
    assert.equal(urgencyForDate(value, now), null);
  }
});
