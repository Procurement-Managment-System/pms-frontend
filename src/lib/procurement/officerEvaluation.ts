import type { BidEvaluationRecord, ConflictDeclarationRecord, ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';

/*
 * The procurement officer's own evaluation: one set of criteria per tender, one score per
 * bid and criterion, all bids side by side. The server has no store for criteria or draft scores
 * yet, so both are kept in this browser until the evaluation is saved as a BidEvaluation.
 */

export type EvaluationStep = 'bids' | 'score' | 'award';
export const evaluationSteps: Array<{ value: EvaluationStep; label: string }> = [
  { value: 'bids', label: 'Bids' },
  { value: 'score', label: 'Score' },
  { value: 'award', label: 'CFO decision' },
];

export type CriteriaGroup = 'technical' | 'financial';
export type OfficerCriterion = { key: string; group: CriteriaGroup; name: string; guidance: string; weight: string; auto?: boolean };
export type OfficerCriteria = { technicalWeight: string; financialWeight: string; rows: OfficerCriterion[] };
/** Scores typed on screen, keyed by `${quoteId}:${criterionKey}`. */
export type OfficerScores = Record<string, string>;
export type OfficerDecision = 'award' | 'rebid' | 'reject';

export const PRICE_KEY = 'price';
// Both scoring APIs use percentages within each group, stored to two decimals.
function rubric(entries: Array<{ name: string; key: string; guidance: string; points: number }>, technical: number, price: number): OfficerCriteria {
  const weights = entries.map(entry => Math.round(entry.points * 10000 / technical));
  const largest = weights.indexOf(Math.max(...weights));
  weights[largest] += 10000 - weights.reduce((sum, weight) => sum + weight, 0);
  const rows: OfficerCriterion[] = entries.map(({ key, name, guidance }, index) => ({
    group: 'technical', key, name, guidance, weight: String(weights[index] / 100),
  }));
  if (price) rows.push({ key: PRICE_KEY, group: 'financial', name: 'Price', guidance: 'Lowest bid gets 100; others scaled by price', weight: '100', auto: true });
  return { technicalWeight: String(technical), financialWeight: String(price), rows };
}

export const defaultCriteria = (): OfficerCriteria => rubric([
  { key: 'requirements', name: 'Meets requirements', points: 30, guidance: 'Does the offer cover everything requested?' },
  { key: 'quality', name: 'Quality', points: 25, guidance: 'How well does the product or service meet the expected quality?' },
  { key: 'delivery', name: 'Delivery time', points: 15, guidance: 'Can the supplier deliver or finish the work on time?' },
], 70, 30);

export function preparedCriteria(doc: ProcurementSolicitationRecord): OfficerCriteria | null {
  const brief = doc.document;
  if (doc.kind !== 'RFP' || !brief?.criteria?.length || !Number(brief.quality_weight)) return null;
  return rubric(brief.criteria.map((entry, index) => ({
    key: `brief-${index}`, name: entry.name, guidance: '', points: Number(entry.weight),
  })), Number(brief.quality_weight), Number(brief.price_weight ?? 0));
}

export const quoteAmount = (quote: Pick<SupplierQuoteRecord, 'amount'>) => Number(String(quote.amount).replace(/,/g, ''));
export const lowestAmount = (quotes: SupplierQuoteRecord[]) => {
  const amounts = quotes.map(quoteAmount).filter((value) => Number.isFinite(value) && value > 0);
  return amounts.length ? Math.min(...amounts) : null;
};
/** The automatic price score: the lowest bid gets 100 and the others are scaled against it. */
export const priceScore = (quote: SupplierQuoteRecord, lowest: number | null) => {
  const amount = quoteAmount(quote);
  return lowest && amount > 0 ? (lowest / amount) * 100 : null;
};

const isPercent = (value: string) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100;
const near100 = (value: number) => Math.abs(value - 100) < 0.001;
export const groupWeightTotal = (criteria: OfficerCriteria, group: CriteriaGroup) => criteria.rows.filter((row) => row.group === group).reduce((total, row) => total + (Number(row.weight) || 0), 0);

/** What stops the criteria from being used; empty when they are complete. */
export function officerCriteriaProblems(criteria: OfficerCriteria) {
  const problems: string[] = [];
  if (!isPercent(criteria.technicalWeight) || !isPercent(criteria.financialWeight)) problems.push('Enter both group weights.');
  else if (!near100(Number(criteria.technicalWeight) + Number(criteria.financialWeight))) problems.push('The technical and financial groups must add up to 100%.');
  if (criteria.rows.some((row) => !row.name.trim())) problems.push('Every criterion needs a name.');
  if (criteria.rows.some((row) => !isPercent(row.weight))) problems.push('Criterion weights must be between 0 and 100.');
  for (const [group, label] of [['technical', 'Technical'], ['financial', 'Financial']] as const) {
    const rows = criteria.rows.filter((row) => row.group === group);
    const groupWeight = Number(group === 'technical' ? criteria.technicalWeight : criteria.financialWeight);
    if (groupWeight > 0 && rows.length === 0) problems.push(`${label} carries ${groupWeight}% but has no criteria.`);
    else if (rows.length && !near100(groupWeight === 0 ? 100 : groupWeightTotal(criteria, group))) problems.push(`${label} criteria must add up to 100%.`);
  }
  return problems;
}

export const scoreKey = (quote: number, criterion: string) => `${quote}:${criterion}`;
export const validScore = (value: string | undefined) => value !== undefined && isPercent(value);

/** The score used for one bid and criterion: typed, or automatic for the price row. */
export function cellScore(scores: OfficerScores, quote: SupplierQuoteRecord, row: OfficerCriterion, lowest: number | null) {
  if (row.auto) return priceScore(quote, lowest);
  const value = scores[scoreKey(quote.id, row.key)];
  return validScore(value) ? Number(value) : null;
}

export function groupScore(criteria: OfficerCriteria, scores: OfficerScores, quote: SupplierQuoteRecord, group: CriteriaGroup, lowest: number | null) {
  const rows = criteria.rows.filter((row) => row.group === group);
  if (!rows.length) return null;
  let total = 0;
  for (const row of rows) {
    const score = cellScore(scores, quote, row, lowest);
    if (score === null) return null;
    total += Number(row.weight) * score;
  }
  return total / 100;
}

export function bidTotal(criteria: OfficerCriteria, scores: OfficerScores, quote: SupplierQuoteRecord, lowest: number | null) {
  let total = 0;
  for (const [group, weight] of [['technical', criteria.technicalWeight], ['financial', criteria.financialWeight]] as const) {
    if (!criteria.rows.some((row) => row.group === group)) continue;
    const score = groupScore(criteria, scores, quote, group, lowest);
    if (score === null) return null;
    total += (Number(weight) * score) / 100;
  }
  return total;
}

export function missingOfficerScores(criteria: OfficerCriteria, scores: OfficerScores, quotes: SupplierQuoteRecord[]) {
  return quotes.reduce((count, quote) => count + criteria.rows.filter((row) => !row.auto && !validScore(scores[scoreKey(quote.id, row.key)])).length, 0);
}

/** Bids with a complete total, best first. */
export function rankBids(criteria: OfficerCriteria, scores: OfficerScores, quotes: SupplierQuoteRecord[]) {
  const lowest = lowestAmount(quotes);
  return quotes
    .map((quote) => ({ quote, total: bidTotal(criteria, scores, quote, lowest) }))
    .filter((item): item is { quote: SupplierQuoteRecord; total: number } => item.total !== null)
    .sort((a, b) => b.total - a.total);
}

/** The full breakdown saved with the evaluation, so the record shows how every bid was scored. */
export function evaluationNotes(criteria: OfficerCriteria, scores: OfficerScores, quotes: SupplierQuoteRecord[], decision: OfficerDecision, chosen: SupplierQuoteRecord | null, reason: string) {
  const lowest = lowestAmount(quotes);
  const lines = [
    `Group weights: Technical ${Number(criteria.technicalWeight)}%; Financial ${Number(criteria.financialWeight)}%`,
    `Criteria: ${criteria.rows.map((row) => `${row.name.trim()} (${row.group}, ${Number(row.weight)}%${row.auto ? ', automatic' : ''})`).join('; ')}`,
  ];
  rankBids(criteria, scores, quotes).forEach(({ quote, total }, index) => {
    const parts = criteria.rows.map((row) => `${row.name.trim()} ${cellScore(scores, quote, row, lowest)?.toFixed(1) ?? '—'}`).join(', ');
    lines.push(`#${index + 1} ${quote.supplier_name} · ${quote.amount} ${quote.currency} · total ${total.toFixed(2)} (${parts})`);
  });
  lines.push(`Recommendation: ${decision}${decision === 'award' && chosen ? ` to ${chosen.supplier_name}` : ''}`);
  if (reason.trim()) lines.push(`Reason: ${reason.trim()}`);
  return lines.join('\n');
}

/* ---------- Kept in this browser until the server stores criteria and draft scores ---------- */

const storageKey = (kind: string, requisition: number | string) => `bid-evaluation:${kind}:${requisition}`;
function read<T>(kind: string, requisition: number | string): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(storageKey(kind, requisition));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(kind: string, requisition: number | string, value: unknown) {
  try { globalThis.localStorage?.setItem(storageKey(kind, requisition), JSON.stringify(value)); } catch { /* storage full or blocked: keep working in memory */ }
}
export const loadCriteria = (requisition: number | string) => read<OfficerCriteria>('criteria', requisition);
export const saveCriteria = (requisition: number | string, criteria: OfficerCriteria) => write('criteria', requisition, criteria);
export const loadScores = (requisition: number | string) => read<OfficerScores>('scores', requisition) ?? {};
export const saveScores = (requisition: number | string, scores: OfficerScores) => write('scores', requisition, scores);

/* ---------- Where each requisition stands, for the start list and the step bar ---------- */

export type NextStep = { step: EvaluationStep | null; label: string; group: 'mine' | 'waiting' | 'done'; tone: 'brand' | 'success' | 'warning' | 'neutral' };

export function nextStepFor(input: {
  requisition: number;
  solicitation: ProcurementSolicitationRecord | null;
  openSolicitation: ProcurementSolicitationRecord | null;
  quotes: SupplierQuoteRecord[] | undefined;
  evaluations: BidEvaluationRecord[];
  declaration: ConflictDeclarationRecord | undefined;
  closingLabel: (value: string) => string;
}): NextStep {
  const { solicitation, openSolicitation, quotes, evaluations, declaration } = input;
  if (!solicitation) {
    return openSolicitation
      ? { step: null, label: `Waiting · RFQ closes ${input.closingLabel(openSolicitation.closing_at)}`, group: 'waiting', tone: 'neutral' }
      : { step: null, label: 'Waiting · no RFQ yet', group: 'waiting', tone: 'neutral' };
  }
  if (declaration && declaration.status !== 'none') return { step: null, label: 'Stepped aside', group: 'done', tone: 'warning' };
  if (quotes?.some((quote) => quote.status === 'AWARDED')) return { step: 'award', label: 'Awarded', group: 'done', tone: 'success' };
  if (quotes && quotes.length === 0) return { step: 'bids', label: 'No bids received', group: 'done', tone: 'neutral' };
  if (quotes?.some((quote) => quote.status === 'SUBMITTED')) return { step: 'bids', label: '1 · Open the bids', group: 'mine', tone: 'brand' };
  if (evaluations.length) return { step: 'award', label: ['award', 'review'].includes(evaluations[0].recommendation) ? 'Awaiting CFO award' : 'Sent to CFO', group: 'waiting', tone: 'warning' };
  return { step: 'bids', label: '2 · Choose evaluator', group: 'mine', tone: 'brand' };
}
