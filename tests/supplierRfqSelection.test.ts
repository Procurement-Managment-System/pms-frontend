import assert from 'node:assert/strict';
import test from 'node:test';
import { clearSupplierRfqSelection, readSupplierRfqSelection, rememberSupplierRfq } from '../src/services/supplierRfqSelection.ts';

test('ignores the legacy RFQ selection and clears only the departing supplier', (context) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const stored = new Map<string, string>([['supplier-active-rfq', '123']]);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  } } });
  context.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  assert.equal(readSupplierRfqSelection('1'), 0);
  assert.ok(!stored.has('supplier-active-rfq'));
  rememberSupplierRfq('1', 100);
  rememberSupplierRfq('2', 200);
  assert.equal(readSupplierRfqSelection('1'), 100);
  clearSupplierRfqSelection(1);
  assert.equal(readSupplierRfqSelection('1'), 0);
  assert.equal(readSupplierRfqSelection('2'), 200);
});
