import type { AwardRecord } from '../../../api/procurement/awards.ts';
import type {
  BidEvaluationRecord,
  SupplierQuoteRecord,
} from '../../../api/procurement/evaluations.ts';
import { formatDate, formatMoney } from '../../../lib/format/index.ts';

/** The figures shown for an award: amount, evaluation score, price rank and evaluator. */
export function awardFacts(
  award: AwardRecord,
  quotes: SupplierQuoteRecord[],
  evaluations: BidEvaluationRecord[],
) {
  const quote = quotes.find((item) => item.id === award.winning_quote);
  const evaluation = evaluations.find((item) => item.id === award.bid_evaluation);
  const byPrice = [...quotes].sort((a, b) => Number(a.amount) - Number(b.amount));
  const rank = quote ? byPrice.findIndex((item) => item.id === quote.id) + 1 : 0;
  const bids = `${quotes.length} bid${quotes.length === 1 ? '' : 's'}`;
  return {
    supplier: quote?.supplier_name ?? award.winning_quote_reference,
    amount: quote ? formatMoney(quote.amount, { currency: quote.currency }) : '—',
    score: evaluation ? `${Number(evaluation.score).toFixed(2)} / 100` : '—',
    rank: rank === 0 ? '—' : rank === 1 ? `Lowest of ${bids}` : `#${rank} of ${bids}`,
    evaluator: evaluation
      ? `${evaluation.evaluator_name || 'Procurement Officer'} · ${formatDate(evaluation.evaluation_date)}`
      : '—',
  };
}

export function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter((word) => /^[A-Za-z]/.test(word))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase());
  return letters.join('') || '?';
}
