import assert from 'node:assert/strict';
import test from 'node:test';
import { contractItems, needsContract, sumAmounts, withContractItems } from '../src/utils/contractLines.ts';

const items = [
  { id: 1, catalogue_item: 1, catalogue_item_name: 'Bench', quantity: 3, item_type: 'goods' as const },
  { id: 2, catalogue_item: null, catalogue_item_name: '', quantity: 10, item_type: 'services' as const },
];

test('a contract covers services requests and the service lines of mixed requests', () => {
  assert.deepEqual(contractItems({ request_type: 'mixed', items }).map((item) => item.id), [2]);
  assert.deepEqual(contractItems({ request_type: 'services', items }).map((item) => item.id), [1, 2]);
  assert.deepEqual(contractItems({ request_type: 'goods', items }), []);
  assert.deepEqual(withContractItems({ request_type: 'mixed', items }).items?.map((item) => item.id), [2]);
});

test('only requisitions with services and no contract need one', () => {
  assert.equal(needsContract({ request_type: 'services', items }), true);
  assert.equal(needsContract({ request_type: 'mixed', items }), true);
  assert.equal(needsContract({ request_type: 'mixed', items: [items[0]] }), false);
  assert.equal(needsContract({ request_type: 'goods', items }), false);
  assert.equal(needsContract({ request_type: 'services', items, contract: { id: 4 } }), false);
});

test('amounts are summed to the cent and ignore blanks', () => {
  assert.equal(sumAmounts(['0.1', '0.2', '', 'abc', -5]), 0.3);
  assert.equal(sumAmounts([11200000, '7200000.00']), 18400000);
});
