import type { ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import type { BadgeTone } from '../../design-system/ui/index.ts';
import { formatDate } from '../format/index.ts';

export type QuotationRow = { quote: SupplierQuoteRecord; solicitation: ProcurementSolicitationRecord };

export const quoteStatusLabel: Record<string, string> = {
  SUBMITTED: 'Submitted',
  UNDER_EVALUATION: 'Under evaluation',
  AWARDED: 'Awarded',
  NOT_SELECTED: 'Not selected',
};
export const quoteStatusTone = (status: string): BadgeTone => status === 'AWARDED' ? 'success' : status === 'NOT_SELECTED' ? 'danger' : status === 'UNDER_EVALUATION' ? 'info' : 'warning';

export type PriceComparison = { position: number; spread: number; label: 'Lowest' | 'Highest' | 'Between'; tone: string };

/** Compares a quote only with the other quotes received for the same solicitation. */
export function comparePrices(quote: SupplierQuoteRecord, peers: SupplierQuoteRecord[]): PriceComparison | null {
  if (peers.length < 2) return null;
  const prices = peers.map((item) => Number(item.amount));
  const amount = Number(quote.amount);
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  const spread = highest - lowest;
  const isLowest = amount === lowest;
  const isHighest = amount === highest;
  return {
    position: spread === 0 ? 50 : ((amount - lowest) / spread) * 100,
    spread: lowest === 0 ? 0 : ((amount - lowest) / lowest) * 100,
    label: isLowest ? 'Lowest' : isHighest ? 'Highest' : 'Between',
    tone: isLowest ? 'bg-emerald-500' : isHighest ? 'bg-rose-500' : 'bg-amber-500',
  };
}

export function deliveryLabel(quote: SupplierQuoteRecord) {
  if (quote.delivery_date) return formatDate(quote.delivery_date);
  if (quote.delivery_days) return `${quote.delivery_days} day${quote.delivery_days === 1 ? '' : 's'}`;
  return '—';
}

