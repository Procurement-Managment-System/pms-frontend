import assert from 'node:assert/strict';
import test from 'node:test';
import { logout } from '../src/services/logout.ts';

function fixture(context: { after: (callback: () => void) => void }, redirectTo?: string) {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const removed: string[] = [], redirects: string[] = [];
  const calls: { url: string; init?: RequestInit }[] = [];
  const storage = { removeItem: (key: string) => removed.push(key) };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    sessionStorage: storage, localStorage: storage,
    location: { replace: (path: string) => redirects.push(path) },
  } });
  let fail = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input); calls.push({ url, init });
    const isLogout = url.endsWith('/auth/logout/');
    return new Response(JSON.stringify(isLogout
      ? (fail ? { detail: 'Logout unavailable' } : { authenticated: false, redirectTo })
      : { csrfToken: 'fresh-logout-token', user: { id: 42 } }), {
      status: isLogout && fail ? 500 : 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete (globalThis as { window?: Window }).window;
    else Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
  });
  return { removed, redirects, calls, fail: (value: boolean) => { fail = value; } };
}

test('logout refreshes CSRF, ends the real session once and removes local identity before redirecting', async context => {
  const state = fixture(context);
  const first = logout();
  assert.equal(logout(), first, 'repeated clicks share the same operation');
  await first;
  assert.deepEqual(state.calls.map(c => c.url), ['/backend/api/auth/session/', '/backend/api/auth/logout/']);
  assert.equal(state.calls[0].init?.cache, 'no-store');
  assert.ok(state.calls.every(c => c.init?.credentials === 'include'));
  assert.equal(state.calls[1].init?.method, 'POST');
  assert.equal(new Headers(state.calls[1].init?.headers).get('X-CSRFToken'), 'fresh-logout-token');
  assert.ok(state.removed.includes('greenhill-dev-preview-user'));
  assert.ok(state.removed.includes('gh-profile'));
  assert.ok(state.removed.includes('greenhill-store-demo-grns'));
  assert.ok(state.removed.includes('greenhill-store-demo-last-grn'));
  assert.ok(state.removed.includes('greenhill-store-demo-returns'));
  assert.ok(state.removed.includes('gh-drafts'));
  assert.ok(state.removed.includes('gh-requisition-drafts'));
  assert.ok(state.removed.includes('greenhill.budget-holder.approvals-completed.42'));
  assert.ok(!state.removed.includes('greenhill.budget-holder.approvals-completed.43'));
  assert.ok(state.removed.includes('greenhill.department-head.approvals-completed'));
  for (const key of ['greenhill.finance.payment-draft', 'greenhill.finance.budget-review-drafts']) {
    assert.ok(state.removed.includes(key));
    assert.ok(state.removed.includes(key + '.42'));
    assert.ok(!state.removed.includes(key + '.43'));
  }
  assert.deepEqual(state.redirects, ['/']);
});

test('failed logout retains the workspace identity and permits retry', async context => {
  const state = fixture(context);
  state.fail(true);
  await assert.rejects(logout());
  assert.deepEqual(state.removed, []);
  assert.deepEqual(state.redirects, []);
  state.fail(false);
  await logout();
  assert.deepEqual(state.redirects, ['/']);
});

test('staff logout navigates through central Auth after ending the local session', async context => {
  const redirect = 'https://auth.example.test/auth/logout-redirect/?next=https%3A%2F%2Fpms.example.test';
  const state = fixture(context, redirect);
  await logout();
  assert.equal(state.calls[1].init?.method, 'POST');
  assert.deepEqual(state.redirects, [redirect]);
});
