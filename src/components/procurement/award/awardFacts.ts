import type { AwardRecord } from '../../../api/procurement/awards.ts';
import type {
  BidEvaluationRecord,
  SupplierQuoteRecord,
} from '../../../api/procurement/evaluations.ts';
import { formatDate, formatMoney } from '../../../lib/format/index.ts';

/** The backend records a committee's recommendation with this as the evaluation's criteria. */
const COMMITTEE_CRITERIA = 'Evaluation committee';

/**
 * Who evaluated: the evaluation committee, or the officer who scored alone.
 * Until the backend says so directly (backend note B6), the committee is recognised by the
 * criteria text it records.
 */
export function evaluatorName(evaluation: Pick<BidEvaluationRecord, 'criteria' | 'evaluator_name'>) {
  return evaluation.criteria.trim() === COMMITTEE_CRITERIA ? 'Evaluation committee' : evaluation.evaluator_name || 'Procurement Officer';
}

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
      ? `${evaluatorName(evaluation)} · ${formatDate(evaluation.evaluation_date)}`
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
