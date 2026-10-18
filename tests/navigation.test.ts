import assert from 'node:assert/strict';
import test from 'node:test';
import { navigation, navigationForAccess } from '../src/config/navigation.ts';

test('account navigation uses the shared link definitions and stable order', () => {
  const items = navigationForAccess(['Support & activity', 'Organisations']);
  assert.deepEqual(
    items.map((item) => item.label),
    ['Organisations', 'Support & activity'],
  );
  assert.equal(
    items[0],
    navigation.find((item) => item.label === 'Organisations'),
  );
});
test('Users & Permissions appears after Dashboard when the account has access', () => {
  const items = navigationForAccess(['Users & Permissions']);
  assert.deepEqual(
    items.map((item) => item.label),
    ['Users & Permissions'],
  );
  assert.equal(items[0], navigation[0]);
});
test('explicitly empty access grants no module links and unknown links are ignored', () => {
  assert.deepEqual(navigationForAccess([]), []);
  assert.deepEqual(navigationForAccess(['unknown']), []);
});
test('existing administrator payloads retain their navigation until account grants are supplied', () => {
  assert.equal(navigationForAccess(), navigation);
});
