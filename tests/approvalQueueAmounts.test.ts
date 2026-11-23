import assert from 'node:assert/strict';
import test from 'node:test';
import { requestAmount } from '../src/utils/approvalQueue.ts';
import type { RequisitionRecord } from '../src/api/requisitions/requisitions.ts';

test('approval amounts use budget prices and never treat missing prices as zero', () => {
  const priced = { items: [{ unit_price: '3500.00', quantity: 3 }] } as RequisitionRecord;
  assert.equal(requestAmount(priced), 10500);
  assert.equal(requestAmount({ ...priced, items: [{ ...priced.items[0], unit_price: null }] }), null);
  assert.equal(requestAmount({ ...priced, items: [{ ...priced.items[0], unit_price: '' }] }), null);
  assert.equal(requestAmount({ ...priced, estimated_total: '12000.00' }), 12000);
});
