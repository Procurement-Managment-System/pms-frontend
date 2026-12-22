import { expect, it } from 'vitest';
import { lineAmount, lineAmountText, requisitionLinesTotal } from './requisitionAmounts.ts';

it('values each line from its total or its unit price, and totals priced lines', () => {
  expect(lineAmount({ quantity: 3, unit_price: '2500.00' })).toBe(7500);
  expect(lineAmount({ quantity: 3, line_total: '7000' })).toBe(7000);
  expect(lineAmount({ quantity: 3 })).toBeNull();
  expect(lineAmountText({ quantity: 3, unit_price: 2500 })).toMatch(/2,500.*each.*7,500/);
  expect(lineAmountText({ quantity: 3 })).toBe('Price not set');
  expect(requisitionLinesTotal([{ quantity: 2, unit_price: 100 }, { quantity: 5 }])).toBe(200);
  expect(requisitionLinesTotal([{ quantity: 5 }])).toBeNull();
});
