import { describe, expect, it } from 'vitest';
import { orderedValueSummary } from './orderedValue.ts';

const requisition = (
  id: number,
  estimated_total: string | null,
  status = 'APPROVED',
  items: { unit_price: string | null; quantity: number }[] = [],
) =>
  ({ id, status, estimated_total, items }) as unknown as Parameters<
    typeof orderedValueSummary
  >[0][number];
const order = (requisitionId: number, total: string) => ({ requisition: requisitionId, total });

describe('orderedValueSummary', () => {
  it('compares purchase order totals with approved requisitions still awaiting an order', () => {
    const summary = orderedValueSummary(
      [requisition(1, '400000'), requisition(2, '300000'), requisition(3, '600000')],
      [order(1, '380000'), order(9, '220000')],
    );
    // Requisition 1 is ordered (its order total counts, not its estimate); 2 and 3 are awaiting.
    expect(summary.ordered).toBe(600000);
    expect(summary.awaiting).toBe(900000);
    expect(summary.approved).toBe(1500000);
    expect(summary.percent).toBe(40);
    expect(summary).toMatchObject({ orderCount: 2, awaitingCount: 2, unpricedCount: 0 });
  });

  it('uses priced lines when there is no estimate, and counts requisitions with neither', () => {
    const summary = orderedValueSummary(
      [
        requisition(1, null, 'APPROVED', [{ unit_price: '1000', quantity: 5 }]),
        requisition(2, null),
        requisition(3, ''),
      ],
      [],
    );
    expect(summary.awaiting).toBe(5000);
    expect(summary).toMatchObject({ awaitingCount: 1, unpricedCount: 2, percent: 0 });
  });

  it('ignores requisitions that are not approved', () => {
    const summary = orderedValueSummary(
      [requisition(1, '500', 'REJECTED'), requisition(2, '500', 'SUBMITTED')],
      [],
    );
    expect(summary).toMatchObject({ approved: 0, percent: null, awaitingCount: 0 });
  });

  it('has nothing to measure without approved value or orders', () => {
    expect(orderedValueSummary([], []).percent).toBeNull();
  });

  it('never shows 100% while approved value is still awaiting an order, nor 0% once something is ordered', () => {
    expect(orderedValueSummary([requisition(2, '1')], [order(1, '999999')]).percent).toBe(99);
    expect(orderedValueSummary([requisition(2, '999999')], [order(1, '1')]).percent).toBe(1);
    expect(orderedValueSummary([], [order(1, '500')]).percent).toBe(100);
  });
});
