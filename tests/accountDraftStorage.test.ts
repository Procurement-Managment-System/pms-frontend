import assert from 'node:assert/strict';
import test from 'node:test';
import { accountDraftKeys, clearAccountDrafts, readAccountDraft, writeAccountDraft } from '../src/services/accountDraftStorage.ts';

test('removes legacy drafts, isolates two accounts and clears only the account signing out', (context) => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const stored = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  } } });
  context.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  for (const key of Object.values(accountDraftKeys)) {
    stored.set(key, 'legacy');
    assert.equal(readAccountDraft(key, '1'), null);
    assert.ok(!stored.has(key));
    assert.throws(() => writeAccountDraft(key, undefined, 'unsafe'), /Sign in/);
    writeAccountDraft(key, '1', 'first');
    assert.equal(readAccountDraft(key, '2'), null);
    writeAccountDraft(key, '2', 'second');
  }

  clearAccountDrafts('1');
  for (const key of Object.values(accountDraftKeys)) {
    assert.equal(readAccountDraft(key, '1'), null);
    assert.equal(readAccountDraft(key, '2'), 'second');
  }
});
