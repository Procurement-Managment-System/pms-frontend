import assert from 'node:assert/strict';
import test from 'node:test';
import { createItem } from '../src/types/requisition.ts';
import { insertSelectedItem } from '../src/utils/requisitionItemSelection.ts';

const selected = { ...createItem(), catalogueItemId: 7, name: 'A4 paper' };
test('selecting a catalogue item replaces the untouched starter card with the chosen item', () => {
  const result = insertSelectedItem([createItem()], selected);
  assert.equal(result.length, 1);
  assert.equal(result[0].catalogueItemId, 7);
  assert.equal(result[0].name, 'A4 paper');
});
test('adding another item preserves specifications and quantities already entered', () => {
  const existing = { ...createItem(), specification: 'For the science lab', quantity: 4 };
  const result = insertSelectedItem([existing], selected);
  assert.equal(result.length, 2);
  assert.deepEqual(result[0], existing);
  assert.deepEqual(result[1], selected);
});
test('repeated selection does not create a duplicate catalogue card', () => {
  assert.deepEqual(insertSelectedItem([selected], { ...selected, id: 'another-card' }), [selected]);
});
test('items outside the catalogue can still be added without replacing earlier custom entries', () => {
  const custom = { ...createItem(), isCustom: true, name: 'Custom equipment' };
  const result = insertSelectedItem([custom], { ...createItem(), isCustom: true });
  assert.equal(result.length, 2);
  assert.deepEqual(result[0], custom);
});
