import type { BidEvaluationRecord, SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';

export function evaluatorLabel(evaluation: BidEvaluationRecord) {
  if (evaluation.source === 'COMMITTEE') {
    return evaluation.committee_members?.length ? `Committee - ${evaluation.committee_members.join(', ')}` : 'Evaluation committee';
  }
  return `Procurement officer - ${evaluation.evaluator_name || evaluation.evaluated_by}`;
}

export function recommendedQuote(evaluation: BidEvaluationRecord, quotes: SupplierQuoteRecord[]) {
  if (evaluation.recommended_quote) return quotes.find(q => q.id === evaluation.recommended_quote);
  if (evaluation.source === 'COMMITTEE' || evaluation.recommendation !== 'award') return undefined;
  // Legacy officer records did not store a quote id. Never guess on a name collision.
  const name = evaluation.notes?.match(/^#1\s+(.+?)\s+\u00b7/m)?.[1]?.trim();
  const matches = quotes.filter(q => q.supplier_name === name);
  return matches.length === 1 ? matches[0] : undefined;
}
