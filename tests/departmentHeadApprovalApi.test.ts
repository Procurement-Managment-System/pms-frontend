import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../src/api/client.ts';
import { requisitionsApi } from '../src/api/requisitions/requisitions.ts';

const originalFetch = globalThis.fetch;

function installFetch(handler: (input: RequestInfo | URL, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return handler(input, init);
  };
  return calls;
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('review and decision API calls use shared authenticated requests', async () => {
  const calls = installFetch((input) => {
    if (String(input).includes('/auth/session/')) return jsonResponse({ csrfToken: 'test-csrf-token' });
    if (String(input).includes('/review/')) return jsonResponse([]);
    const id = Number(String(input).match(/requisitions\/(\d+)\//)?.[1] ?? 0);
    const status = String(input).includes('/approve/')
      ? 'APPROVED'
      : String(input).includes('/return/')
        ? 'RETURNED_FOR_REVISION'
        : 'REJECTED';
    return jsonResponse({ id, status, items: [] });
  });

  try {
    assert.deepEqual(await requisitionsApi.listReview('', 100, new AbortController().signal), []);
    assert.equal((await requisitionsApi.approve(21)).status, 'APPROVED');
    assert.equal((await requisitionsApi.returnForRevision(22, 'Please correct the specifications.')).status, 'RETURNED_FOR_REVISION');
    assert.equal((await requisitionsApi.reject(23, 'The request does not meet requirements.')).status, 'REJECTED');

    const requisitionCalls = calls.filter(({ url }) => url.includes('/api/requisitions/'));
    assert.deepEqual(requisitionCalls.map(({ url }) => new URL(url, 'http://localhost').pathname), [
      '/backend/api/requisitions/review/',
      '/backend/api/requisitions/21/approve/',
      '/backend/api/requisitions/22/return/',
      '/backend/api/requisitions/23/reject/',
    ]);
    assert.ok(calls.every(({ init }) => init?.credentials === 'include'));
    assert.ok(requisitionCalls.slice(1).every(({ init }) => new Headers(init?.headers).get('X-CSRFToken') === 'test-csrf-token'));
    assert.deepEqual(JSON.parse(String(requisitionCalls[2]?.init?.body)), { reason: 'Please correct the specifications.' });
    assert.deepEqual(JSON.parse(String(requisitionCalls[3]?.init?.body)), { reason: 'The request does not meet requirements.' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('approval history returns actual stages and preserves permission errors', async () => {
  const historyPayload = {
    requisition: 45,
    title: 'Medical supplies',
    current_stage: 'Department Head',
    pending_approvers: [],
    stages: [{ id: 3, name: 'Department Head', order: 1, role: 'Department Head', state: 'current', approver: 'Jordan Head', approver_id: 9, acted_at: null, comment: '' }],
    history: [{ id: 4, action: 'APPROVE', stage: 'Department Head', stage_id: 3, approver: 'Jordan Head', approver_id: 9, details: 'Approved.', timestamp: '2026-11-01T09:00:00Z' }],
  };
  const historyCalls = installFetch(() => jsonResponse(historyPayload));
  try {
    const result = await requisitionsApi.approvalHistory(45);
    assert.equal(result.stages[0]?.state, 'current');
    assert.equal(result.history[0]?.approver, 'Jordan Head');
    assert.ok(historyCalls[0]?.url.includes('/api/requisitions/45/approval-history/'));
    assert.equal(historyCalls[0]?.init?.credentials, 'include');
  } finally {
    globalThis.fetch = originalFetch;
  }

  installFetch(() => jsonResponse({ ...historyPayload, history: [] }));
  try {
    const result = await requisitionsApi.approvalHistory(45);
    assert.equal(result.stages.length, 1);
    assert.deepEqual(result.history, []);
  } finally {
    globalThis.fetch = originalFetch;
  }

  installFetch(() => jsonResponse({ detail: 'Not found.' }, 404));
  try {
    await assert.rejects(requisitionsApi.approvalHistory(99), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 404);
      assert.equal(error.message, 'Not found.');
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('tracking endpoint provides request-specific workflow data', async () => {
  const trackingCalls = installFetch(() => jsonResponse({
    id: 31,
    title: 'Network equipment',
    status: 'SUBMITTED',
    status_display: 'Submitted',
    is_emergency: false,
    current_level: 5,
    current_level_name: 'Technology Review',
    workflow_route: 7,
    workflow_route_name: 'Technology procurement route',
    submitted_at: '2026-10-31T10:00:00Z',
    updated_at: '2026-10-31T10:00:00Z',
    needs_changes: false,
    latest_review: null,
    pending_approvers: [{ id: 8, name: 'Assigned reviewer' }],
    reviews: [],
  }));
  try {
    const tracking = await requisitionsApi.tracking(31);
    assert.equal(tracking.current_level_name, 'Technology Review');
    assert.equal(tracking.pending_approvers?.[0]?.name, 'Assigned reviewer');
    assert.ok(trackingCalls[0]?.url.includes('/api/requisitions/31/tracking/'));
    assert.equal(trackingCalls[0]?.init?.credentials, 'include');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('decision API errors remain visible to callers', async () => {
  installFetch(() => jsonResponse({ detail: 'This request is no longer awaiting your review.' }, 409));
  try {
    await assert.rejects(requisitionsApi.approve(52), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 409);
      assert.equal(error.message, 'This request is no longer awaiting your review.');
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
