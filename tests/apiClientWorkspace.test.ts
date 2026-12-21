import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchFile, request, requestWithoutAuth, setActiveWorkspace } from '../src/api/client.ts';

test('signed-in calls name the active workspace; anonymous and signed-out calls do not', async (context) => {
  const originalFetch = globalThis.fetch;
  const sent: (string | null)[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    sent.push(new Headers(init?.headers).get('X-PMS-Workspace'));
    return new Response('{}', { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
    setActiveWorkspace('');
  });

  setActiveWorkspace('system-admin');
  await request('/api/users/');
  await fetchFile('/api/reports/export/');
  await requestWithoutAuth('/api/public/');
  await fetchFile('/api/public/file/', true);
  setActiveWorkspace('');
  await request('/api/users/');

  assert.deepEqual(sent, ['system-admin', 'system-admin', null, null, null]);
});
