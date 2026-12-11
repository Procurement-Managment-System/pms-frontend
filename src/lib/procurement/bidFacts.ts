import { formatDate } from '../format/index.ts';

/** The parts of a supplier bid both the officer and committee members see. */
export interface BidLike {
  id: number;
  supplier_name: string;
  amount: string;
  currency: string;
  response: string;
  submitted_at: string;
  reference?: string;
  valid_until?: string | null;
  delivery_days?: number | null;
  delivery_date?: string | null;
  delivery_terms?: string;
  payment_terms?: string;
  /** `description` is shown when the server sends item names; otherwise "Item 1", "Item 2". */
  lines?: Array<{ line_key: string; quantity: number; unit_price: string; line_total: string; description?: string }>;
}

export function deliveryLabel(bid: BidLike) {
  const date = bid.delivery_date ? `By ${formatDate(bid.delivery_date)}` : '';
  const days = bid.delivery_days == null ? '' : `${bid.delivery_days} ${bid.delivery_days === 1 ? 'day' : 'days'}`;
  return [date, days].filter(Boolean).join(' · ') || 'Not stated';
}

/** Short facts for a card: delivery, payment and validity. */
export function bidFacts(bid: BidLike) {
  return [
    { label: 'Delivery', value: deliveryLabel(bid) },
    { label: 'Payment', value: bid.payment_terms?.trim() || 'Not stated' },
    { label: 'Valid until', value: formatDate(bid.valid_until, { missing: 'Not stated' }) },
  ];
}
