import assert from 'node:assert/strict';
import test from 'node:test';
import { receiptLinesError, intakeOrderStatus, storesReceivingApi, type ReceiptInput } from '../src/api/stores/receiving.ts';

const line = { po_line_key: { requisition_item: 12 }, received_qty: 4, accepted_qty: 3, rejected_qty: 1 };
const input: ReceiptInput = { purchase_order: 8, delivery_type: 'PARTIAL', lines: [line] };

test('validates whole receipt quantities and keeps canonical status meaning', () => {
  assert.equal(receiptLinesError(input.lines), '');
  assert.match(receiptLinesError([]), /at least one item/);
  assert.match(receiptLinesError([{ ...line, accepted_qty: 3.5 }]), /whole/);
  assert.match(receiptLinesError([{ ...line, accepted_qty: 2 }]), /add up/);
  assert.deepEqual(['DISPATCHED', 'ACKNOWLEDGED', 'DISPUTED', 'PARTIALLY_RECEIVED', 'RECEIVED'].map(intakeOrderStatus),
    ['Dispatched', 'Acknowledged', 'Disputed', 'Partially received', 'Received']);
});

test('intake, receipt drafts and verification follow the server routes', async (context) => {
  const original = globalThis.fetch;
  const requests: { url: URL; method: string; body: unknown }[] = [];
  globalThis.fetch = async (request, options) => {
    const url = new URL(String(request), 'https://example.test');
    if (url.pathname.endsWith('/auth/session/')) return Response.json({ csrfToken: 'test' });
    requests.push({ url, method: options?.method ?? 'GET', body: options?.body });
    return Response.json(url.pathname.endsWith('/verify/') ? { already_verified: true, delivery_recorded: false } : {});
  };
  context.after(() => { globalThis.fetch = original; });
  await storesReceivingApi.orders(2, 'PO-0008');
  await storesReceivingApi.order(8);
  await storesReceivingApi.receipts(1, 'GRN');
  await storesReceivingApi.create(input);
  await storesReceivingApi.receipt(1);
  await storesReceivingApi.edit(1, { delivery_type: 'PARTIAL', lines: [line] });
  assert.equal((await storesReceivingApi.verify(1)).already_verified, true);
  assert.deepEqual(requests.map(({ url, method }) => method + ' ' + url.pathname), [
    'GET /backend/api/stores/purchase-orders/', 'GET /backend/api/stores/purchase-orders/8/',
    'GET /backend/api/stores/receipts/', 'POST /backend/api/stores/receipts/',
    'GET /backend/api/stores/receipts/1/', 'PATCH /backend/api/stores/receipts/1/',
    'POST /backend/api/stores/receipts/1/verify/',
  ]);
  assert.equal(requests[0]?.url.searchParams.get('page'), '2');
  assert.equal(requests[0]?.url.searchParams.get('q'), 'PO-0008');
  assert.equal(requests[2]?.url.searchParams.get('search'), 'GRN');
  assert.deepEqual(JSON.parse(String(requests[3]?.body)), input);
  assert.deepEqual(JSON.parse(String(requests[5]?.body)), { delivery_type: 'PARTIAL', lines: [line] });
});
