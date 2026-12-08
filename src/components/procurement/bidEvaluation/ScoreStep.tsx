import type { ReactNode } from 'react';
import { LuArrowRight } from 'react-icons/lu';
import type { SupplierQuoteRecord } from '../../../api/procurement/evaluations.ts';
import { Badge, Button, Card, DataTable, Input, Textarea, type DataTableColumn } from '../../../design-system/index.ts';
import { formatMoney } from '../../../lib/format/index.ts';
import {
  bidTotal,
  cellScore,
  groupScore,
  lowestAmount,
  missingOfficerScores,
  rankBids,
  scoreKey,
  validScore,
  type CriteriaGroup,
  type OfficerCriteria,
  type OfficerCriterion,
  type OfficerDecision,
  type OfficerScores,
} from '../../../lib/procurement/officerEvaluation.ts';
import { ChoiceCards } from './ChoiceCards.tsx';

export type ScoringMode = 'self' | 'committee';
type GridRow = { kind: 'group'; group: CriteriaGroup; label: string; weight: string } | { kind: 'criterion'; criterion: OfficerCriterion };

export interface ScoreStepProps {
  mode: ScoringMode;
  onModeChange: (mode: ScoringMode) => void;
  criteria: OfficerCriteria;
  scores: OfficerScores;
  onScoresChange: (scores: OfficerScores) => void;
  quotes: SupplierQuoteRecord[];
  decision: OfficerDecision;
  onDecisionChange: (decision: OfficerDecision) => void;
  reason: string;
  onReasonChange: (reason: string) => void;
  saving: boolean;
  error: string;
  onSave: () => void;
  /** Why scoring can't start yet (no declaration, no criteria), with a way to fix it. */
  blocker?: { text: string; action?: string; onAction?: () => void } | null;
  /** The committee panel, shown when the committee scores. */
  committee: ReactNode;
}

const ordinal = (rank: number) => `${rank}${rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'}`;

/** Step 3: who scores, then one grid with every bid side by side. */
export function ScoreStep(props: ScoreStepProps) {
  const { mode, criteria, scores, quotes, decision, reason } = props;
  const lowest = lowestAmount(quotes);
  const ranked = rankBids(criteria, scores, quotes);
  const rankOf = (id: number) => ranked.findIndex((item) => item.quote.id === id) + 1;
  const missing = missingOfficerScores(criteria, scores, quotes);
  const top = ranked[0]?.quote ?? null;
  const set = (quote: number, criterion: string, value: string) => props.onScoresChange({ ...scores, [scoreKey(quote, criterion)]: value });

  const rows: GridRow[] = (['technical', 'financial'] as const).flatMap((group) => {
    const items = criteria.rows.filter((row) => row.group === group);
    if (!items.length) return [];
    const header: GridRow = { kind: 'group', group, label: group === 'technical' ? 'Technical' : 'Financial', weight: group === 'technical' ? criteria.technicalWeight : criteria.financialWeight };
    return [header, ...items.map((criterion): GridRow => ({ kind: 'criterion', criterion }))];
  });

  const columns: DataTableColumn<GridRow>[] = [
    { key: 'criterion', header: 'Criterion', cell: (row) => row.kind === 'group' ? <strong>{row.label}</strong>
      : <span className="inline-flex items-center gap-2">{row.criterion.name}{row.criterion.auto && <Badge tone="info">auto</Badge>}</span> },
    { key: 'weight', header: 'Weight', align: 'end', className: 'whitespace-nowrap', cell: (row) => row.kind === 'group' ? <strong className="text-accent-ink">{Number(row.weight)}%</strong> : `${Number(row.criterion.weight)}%` },
    ...quotes.map((quote): DataTableColumn<GridRow> => ({
      key: `q${quote.id}`,
      align: 'end',
      header: <span className="block text-right">{quote.supplier_name}<span className="block font-normal normal-case">{formatMoney(quote.amount, { currency: quote.currency })}</span></span>,
      cell: (row) => {
        if (row.kind === 'group') { const value = groupScore(criteria, scores, quote, row.group, lowest); return <strong className="tabular-nums">{value === null ? '—' : value.toFixed(1)}</strong>; }
        if (row.criterion.auto) { const value = cellScore(scores, quote, row.criterion, lowest); return <span className="tabular-nums text-muted">{value === null ? '—' : Number(value.toFixed(1))}</span>; }
        const value = scores[scoreKey(quote.id, row.criterion.key)] ?? '';
        const invalid = value !== '' && !validScore(value);
        return <div className="ms-auto w-20"><Input size="sm" type="number" min="0" max="100" inputMode="decimal" className="text-right" aria-label={`${row.criterion.name} score for ${quote.supplier_name}`} aria-invalid={invalid || undefined} value={value} onChange={(event) => set(quote.id, row.criterion.key, event.target.value)} /></div>;
      },
    })),
  ];
  const totals = [
    { key: 'total', label: 'Total score', values: Object.fromEntries(quotes.map((quote) => { const total = bidTotal(criteria, scores, quote, lowest); return [`q${quote.id}`, <strong key="t" className={rankOf(quote.id) === 1 ? 'text-success-text' : undefined}>{total === null ? '—' : total.toFixed(2)}</strong>]; })) },
    { key: 'rank', label: 'Rank', values: Object.fromEntries(quotes.map((quote) => { const rank = rankOf(quote.id); return [`q${quote.id}`, rank ? <Badge key="r" tone={rank === 1 ? 'success' : 'neutral'}>{ordinal(rank)}</Badge> : '—']; })) },
  ];

  return <div className="space-y-4">
    <Card as="section" aria-labelledby="who-scores-heading" className="space-y-3">
      <h2 id="who-scores-heading" className="m-0 text-base font-bold">Who scores the bids?</h2>
      <ChoiceCards label="Who scores the bids" value={mode} onValueChange={props.onModeChange} options={[
        { value: 'self', title: 'I’ll score', description: 'For smaller purchases you evaluate alone.' },
        { value: 'committee', title: 'Committee scores', description: 'Invite members by email. Each scores on their own link.' },
      ]} />
    </Card>

    {props.blocker ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-warning-border bg-warning-bg p-4 text-sm text-warning-text">
      <span>{props.blocker.text}</span>{props.blocker.action && <Button size="sm" variant="outline" onClick={props.blocker.onAction}>{props.blocker.action}</Button>}
    </div> : mode === 'committee' ? props.committee : <Card as="section" aria-labelledby="score-heading" className="space-y-4">
      <div><h2 id="score-heading" className="m-0 text-base font-bold">Score each bid from 0 to 100</h2><p className="mb-0 mt-1 text-sm text-muted">Weighted totals and ranking update as you type. Your scores are kept in this browser until you save.</p></div>
      <DataTable label="Scores for every bid" columns={columns} rows={rows} rowKey={(row) => row.kind === 'group' ? `g-${row.group}` : row.criterion.key} totals={totals} framed={false} className="rounded-card border border-line" empty={{ title: 'No bids to score.' }} />

      <ChoiceCards label="Your recommendation" columnsClassName="sm:grid-cols-3" value={decision} onValueChange={props.onDecisionChange} options={[
        { value: 'award', title: 'Award to top bid', description: top ? top.supplier_name : 'Finish scoring to see the top bid' },
        { value: 'rebid', title: 'Rebid', description: 'Run the RFQ again' },
        { value: 'reject', title: 'Reject all', description: 'None is acceptable' },
      ]} />
      <label className="block text-sm font-semibold" htmlFor="officer-reason">Reason (carried into the award)
        <Textarea id="officer-reason" rows={3} maxLength={2000} value={reason} onChange={(event) => props.onReasonChange(event.target.value)} placeholder="Why this recommendation, referring to the scores." className="mt-1.5 w-full" />
      </label>
      {props.error && <p role="alert" className="m-0 text-sm text-danger-text">{props.error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="m-0 text-xs text-muted">{missing ? `${missing} score${missing === 1 ? '' : 's'} still to enter.` : 'All criteria scored ✓ · Saved with the full breakdown to the evaluation record.'}</p>
        <Button iconEnd={<LuArrowRight />} loading={props.saving} onClick={props.onSave}>Save evaluation and continue</Button>
      </div>
    </Card>}
  </div>;
}
