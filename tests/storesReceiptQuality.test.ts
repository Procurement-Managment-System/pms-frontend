import assert from 'node:assert/strict';
import test from 'node:test';
import { discrepancyPhotoError, receiptQualityApi } from '../src/api/stores/receiptQuality.ts';

const photo = new File(['photo'], 'receipt.png', { type: 'image/png' });

test('photo restrictions cover type, size and the five-photo cap', () => {
  assert.equal(discrepancyPhotoError(photo, 4), '');
  assert.match(discrepancyPhotoError(photo, 5), /five/);
  assert.match(discrepancyPhotoError(new File(['x'], 'receipt.pdf'), 0), /JPG/);
  assert.match(discrepancyPhotoError(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'receipt.png'), 0), /5 MB/);
});

test('receipt quality posts scoped problem, photo, resolution and score data', async (context) => {
  const original = globalThis.fetch;
  const calls: { address: string; body?: unknown }[] = [];
  globalThis.fetch = async (input, options) => {
    const address = String(input);
    if (address.endsWith('/auth/session/')) return Response.json({ csrfToken: 'test' });
    calls.push({ address: (options?.method ?? 'GET') + ' ' + address, body: options?.body });
    return Response.json({});
  };
  context.after(() => { globalThis.fetch = original; });
  const discrepancy = { line: 3, quantity: 2, description: 'Two extra cartons', type: 'OVER_DELIVERED' as const };
  const score = { delivery_timeliness: 4, quality: 5, quantity_accuracy: 4, documentation: 3, comment: 'Complete' };
  await receiptQualityApi.discrepancies(2);
  await receiptQualityApi.report(2, discrepancy);
  await receiptQualityApi.uploadPhoto(6, photo);
  await receiptQualityApi.resolve(6, 'Supplier confirmed the extra cartons');
  await receiptQualityApi.score(2);
  await receiptQualityApi.saveScore(2, score);
  assert.deepEqual(calls.map(call => call.address), [
    'GET /backend/api/stores/receipts/2/discrepancies/',
    'POST /backend/api/stores/receipts/2/discrepancies/',
    'POST /backend/api/stores/discrepancies/6/photos/',
    'PATCH /backend/api/stores/discrepancies/6/resolve/',
    'GET /backend/api/stores/receipts/2/score/',
    'POST /backend/api/stores/receipts/2/score/',
  ]);
  assert.deepEqual(JSON.parse(String(calls[1]?.body)), discrepancy);
  assert.ok(calls[2]);
  assert.equal((calls[2].body as FormData).get('file'), photo);
  assert.deepEqual(JSON.parse(String(calls[3]?.body)), { resolution_note: 'Supplier confirmed the extra cartons' });
  assert.deepEqual(JSON.parse(String(calls[5]?.body)), score);
});
