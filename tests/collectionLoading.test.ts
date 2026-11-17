import assert from 'node:assert/strict';
import test from 'node:test';
import { listRecords } from '../src/hooks/useApiCollection.ts';

test('catalogue batches expose the first items before later pages finish without losing records', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousFetch = globalThis.fetch;
  const pages: { id: number }[][] = [];
  const paths: string[] = [];
  let completeSecond!: (response: Response) => void;
  let startSecond!: () => void;
  const second = new Promise<Response>((resolve) => { completeSecond = resolve; });
  const secondStarted = new Promise<void>((resolve) => { startSecond = resolve; });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'http://localhost' } } });
  globalThis.fetch = async (input) => {
    paths.push(String(input));
    if (paths.length === 1) return Response.json({ results: [{ id: 1 }], next: 'http://localhost/api/catalogue/items/?page=2&page_size=500' });
    startSecond();
    return second;
  };
  try {
    const loading = listRecords<{ id: number }>('/api/catalogue/items/', undefined, false, {
      pageSize: 500, onPage: (items) => pages.push(items),
    });
    await Promise.race([secondStarted, loading]);
    assert.equal(paths.length, 2);
    assert.deepEqual(pages, [[{ id: 1 }]]);
    assert.match(paths[0], /page=1&page_size=500/);
    completeSecond(Response.json({ results: [{ id: 2 }], next: null }));
    assert.deepEqual(await loading, [{ id: 1 }, { id: 2 }]);
    assert.deepEqual(pages[0], [{ id: 1 }]);
    assert.deepEqual(pages[1], [{ id: 1 }, { id: 2 }]);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
