import assert from 'node:assert/strict';
import test from 'node:test';
import { endSessionAfterRefresh, pageWasRefreshed } from '../src/app/session/refreshSignOut.ts';

function fixture(context: { after: (callback: () => void) => void }, logoutStatus = 200) {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const removed: string[] = [], redirects: string[] = [];
  const calls: { url: string; init?: RequestInit }[] = [];
  const storage = { removeItem: (key: string) => removed.push(key) };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    sessionStorage: storage, localStorage: storage,
    location: { replace: (path: string) => redirects.push(path) },
  } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input); calls.push({ url, init });
    const isLogout = url.endsWith('/auth/logout/');
    return new Response(JSON.stringify(isLogout ? { authenticated: false } : { csrfToken: 'refresh-token' }), {
      status: isLogout ? logoutStatus : 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete (globalThis as { window?: Window }).window;
    else Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
  });
  return { removed, redirects, calls };
}

test('a refresh ends the server session but keeps drafts and the address', async context => {
  const state = fixture(context);
  assert.equal(await endSessionAfterRefresh(), true);
  const logout = state.calls.find((call) => call.url.endsWith('/auth/logout/'));
  assert.ok(logout);
  assert.equal(logout.init?.method, 'POST');
  assert.deepEqual(state.removed, [], 'drafts and local data are kept');
  assert.deepEqual(state.redirects, [], 'the address is kept');
});

test('the sign-in page is still shown when the server cannot end the session', async context => {
  fixture(context, 500);
  assert.equal(await endSessionAfterRefresh(), true);
});

test('only a browser refresh counts as a refresh', context => {
  const original = globalThis.performance;
  context.after(() => Object.defineProperty(globalThis, 'performance', { configurable: true, value: original }));
  for (const [type, expected] of [['reload', true], ['navigate', false], ['back_forward', false]] as const) {
    Object.defineProperty(globalThis, 'performance', { configurable: true, value: {
      getEntriesByType: () => [{ type }],
    } });
    assert.equal(pageWasRefreshed(), expected, type);
  }
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { getEntriesByType: () => [] } });
  assert.equal(pageWasRefreshed(), false);
});
