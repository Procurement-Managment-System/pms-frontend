import { describe, expect, it } from 'vitest';
import { requisitionAmount, requisitionEstimate, requisitionLinesTotal } from './amount.ts';

const line = (unit_price: string | null, quantity = 2) => ({ unit_price, quantity }) as never;

describe('requisition amounts', () => {
  it('totals priced lines', () => {
    expect(
      requisitionLinesTotal({ estimated_total: null, items: [line('1500'), line('250.5', 4)] }),
    ).toBe(4002);
  });

  it('reports a pending price when any line has none', () => {
    expect(
      requisitionLinesTotal({ estimated_total: null, items: [line('100'), line(null)] }),
    ).toBeNull();
    expect(requisitionLinesTotal({ estimated_total: null, items: [line('')] })).toBeNull();
    expect(requisitionLinesTotal({ estimated_total: null, items: [] })).toBeNull();
  });

  it('prefers the recorded estimate, then the lines', () => {
    expect(requisitionAmount({ estimated_total: '90000', items: [line('1')] })).toBe(90000);
    expect(requisitionAmount({ estimated_total: null, items: [line('10', 3)] })).toBe(30);
    expect(requisitionAmount({ estimated_total: 'n/a', items: [line(null)] })).toBeNull();
  });

  it('reads the estimate on its own', () => {
    expect(requisitionEstimate({ estimated_total: '12.5', items: [] })).toBe(12.5);
    expect(requisitionEstimate({ estimated_total: null, items: [] })).toBeNull();
  });
});
