import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

type AmountSource = Pick<RequisitionRecord, 'estimated_total' | 'items'>;

function finite(value: unknown): number | null {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * The sum of quantity × unit price over a requisition's lines, or null when there are no lines
 * or any line has no price yet ("Price pending").
 */
export function requisitionLinesTotal(record: AmountSource): number | null {
  if (!record.items.length) return null;
  let total = 0;
  for (const item of record.items) {
    const price = finite(item.unit_price);
    const quantity = finite(item.quantity);
    if (price == null || quantity == null) return null;
    total += price * quantity;
  }
  return total;
}

/** The estimate the requester recorded, or null when there is none. */
export function requisitionEstimate(record: AmountSource): number | null {
  return finite(record.estimated_total);
}

/**
 * What a requisition is worth: its recorded estimate, otherwise the total of its priced lines.
 * Null means the value is not known yet.
 */
export function requisitionAmount(record: AmountSource): number | null {
  return requisitionEstimate(record) ?? requisitionLinesTotal(record);
}
