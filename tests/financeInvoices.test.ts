import assert from 'node:assert/strict';
import test from 'node:test';
import { financeInvoicesApi, invoiceMatchMessages } from '../src/api/finance/invoices.ts';
import { confirmCompletedPayment, paymentInvoiceMessages } from '../src/api/finance/payments.ts';

test('invoice, payment readiness, and document operations use the Finance contract', async (context) => {
  const original = globalThis.fetch;
  const calls: { path: string; method: string; body?: BodyInit | null }[] = [];
  globalThis.fetch = async (input, init) => {
    const path = new URL(String(input), 'https://example.test').pathname;
    if (path.endsWith('/auth/session/')) return Response.json({ csrfToken: 'test' });
    calls.push({ path, method: init?.method ?? 'GET', body: init?.body });
    if (path.endsWith('/payments/confirm/')) return Response.json({ invoice_check: { status: 'OK' } });
    if ((path.endsWith('/invoices/') || path.endsWith('/document-verifications/')) && !init?.method) return Response.json([]);
    return Response.json({ id: 1 });
  };
  context.after(() => { globalThis.fetch = original; });
  const form = new FormData();
  form.set('purchase_order', '22');
  form.set('document', new File(['document'], 'invoice.pdf', { type: 'application/pdf' }));
  await financeInvoicesApi.list();
  await financeInvoicesApi.record(form);
  await financeInvoicesApi.detail(1);
  await financeInvoicesApi.recheck(1);
  await financeInvoicesApi.decide(1, 'verify', 'Reviewed override');
  await financeInvoicesApi.decide(1, 'hold', 'Waiting on receipt');
  await financeInvoicesApi.decide(1, 'reject', 'Wrong order');
  await financeInvoicesApi.readiness('22');
  await financeInvoicesApi.documents();
  await financeInvoicesApi.decideDocument(5, 'rejected', 'Wrong attachment');
  const result = await confirmCompletedPayment(form);
  assert.equal(paymentInvoiceMessages[result.invoice_check.status], 'Verified invoices cover the total paid.');
  assert.deepEqual(calls.map(({ path, method }) => method + ' ' + path.replace('/backend', '')), [
    'GET /api/finance/invoices/', 'POST /api/finance/invoices/',
    'GET /api/finance/invoices/1/', 'POST /api/finance/invoices/1/recheck/',
    'POST /api/finance/invoices/1/verify/', 'POST /api/finance/invoices/1/hold/',
    'POST /api/finance/invoices/1/reject/', 'GET /api/finance/purchase-orders/22/payment-readiness/',
    'GET /api/finance/document-verifications/', 'POST /api/finance/document-verifications/5/decision/',
    'POST /api/finance/payments/confirm/',
  ]);
  assert.equal(calls[1]?.body, form);
  assert.deepEqual(JSON.parse(String(calls[4]?.body)), { override_reason: 'Reviewed override' });
  assert.deepEqual(JSON.parse(String(calls[5]?.body)), { reason: 'Waiting on receipt' });
  assert.deepEqual(JSON.parse(String(calls[6]?.body)), { reason: 'Wrong order' });
  assert.deepEqual(JSON.parse(String(calls[9]?.body)), { decision: 'rejected', comment: 'Wrong attachment' });
});

test('invoice match messages use failed checks and preserve server explanations', () => {
  assert.deepEqual(invoiceMatchMessages({ checks: [
    { code: 'VERIFIED_RECEIPT_EXISTS', passed: true },
    { code: 'WITHIN_RECEIVED_VALUE', passed: false },
    { code: 'WITHIN_ORDERED_TOTAL', passed: false, reasons: ['Missing order price.'] },
  ] }), ['The invoice is more than the value of goods received.', 'Missing order price.']);
});

test('invoice download uses the authenticated private document endpoint', async (context) => {
  const original = globalThis.fetch;
  const documentBefore = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const link = { href: '', download: '', click() { clicked = true; } };
  let clicked = false;
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => link,
  } });
  context.after(() => {
    globalThis.fetch = original;
    if (documentBefore) Object.defineProperty(globalThis, 'document', documentBefore);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), '/backend/api/finance/invoices/1/document/');
    assert.equal(init?.credentials, 'include');
    return new Response('invoice document', { headers: { 'content-type': 'application/pdf' } });
  };
  await financeInvoicesApi.document(1, 'invoice.pdf');
  assert.equal(clicked, true);
  assert.equal(link.download, 'invoice.pdf');
  assert.match(link.href, /^blob:/);
});
