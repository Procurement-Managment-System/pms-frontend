import assert from 'node:assert/strict';
import test from 'node:test';
import { readableErrorDetail } from '../src/api/errorMessages.ts';

test('nested validation errors retain useful instructions without raw field names', () => {
  assert.equal(
    readableErrorDetail({
      items: [{ unit: ['Enter a unit of measure.'] }],
      title: ['Enter a title.'],
    }),
    'Enter a unit of measure. Enter a title.',
  );
});
test('technical failures give users a clear next step', () => {
  for (const detail of [
    'CSRF Failed: token missing',
    'Backend endpoint unavailable',
    '[object Object]',
  ]) {
    const message = readableErrorDetail(detail);
    assert.doesNotMatch(message, /CSRF|backend|endpoint|object Object/i);
    assert.match(message, /Refresh|try again/);
  }
});
test('business approval and budget messages remain informative', () => {
  assert.equal(
    readableErrorDetail({ detail: 'Finance approval is required.' }),
    'Finance approval is required.',
  );
  assert.equal(
    readableErrorDetail(['No budget is allocated.', 'No budget is allocated.']),
    'No budget is allocated.',
  );
});
