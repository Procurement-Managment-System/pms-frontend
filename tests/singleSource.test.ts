import assert from 'node:assert/strict';
import test from 'node:test';
import { singleSourceApi } from '../src/api/procurement/singleSource.ts';

const originalFetch = globalThis.fetch;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('records a single-source purchase on the existing single-source endpoint', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes('/auth/session/')) return jsonResponse({ csrfToken: 'test-csrf-token' });
    return jsonResponse(
      {
        id: 3,
        requisition: 42,
        supplier: 7,
        supplier_name: 'LabTech Uganda',
        justification: 'Sole agent',
        procurement_method: 'single_source',
        recorded_by: 1,
        recorded_at: '2026-11-22T10:00:00Z',
      },
      201,
    );
  };
  try {
    const record = await singleSourceApi.record({
      requisition: 42,
      supplier: 7,
      justification: 'Sole agent',
    });
    assert.equal(record.supplier_name, 'LabTech Uganda');
    const post = calls.find(({ url }) => url.includes('/single-source/'))!;
    assert.equal(
      new URL(post.url, 'http://localhost').pathname,
      '/backend/api/requisitions/single-source/',
    );
    assert.equal(post.init?.method, 'POST');
    assert.equal(new Headers(post.init?.headers).get('X-CSRFToken'), 'test-csrf-token');
    assert.deepEqual(JSON.parse(String(post.init?.body)), {
      requisition: 42,
      supplier: 7,
      justification: 'Sole agent',
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('passes on the backend’s reason when a request cannot be recorded', async () => {
  globalThis.fetch = async (input) =>
    String(input).includes('/auth/session/')
      ? jsonResponse({ csrfToken: 'x' })
      : jsonResponse(
          { requisition: ['Competitive sourcing is already recorded for this request.'] },
          400,
        );
  try {
    await assert.rejects(
      singleSourceApi.record({ requisition: 42, supplier: 7, justification: 'Sole agent' }),
      /Competitive sourcing is already recorded/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
