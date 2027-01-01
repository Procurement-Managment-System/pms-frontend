import { evaluationWeight } from '../../../lib/procurement/evaluationWeight.ts';
import { useEffect, useState } from 'react';
import { LuArrowLeft, LuArrowRight, LuFileText, LuTruck, LuWallet } from 'react-icons/lu';
import type { CommitteeCriterion, CommitteeMemberAssignment, CommitteeQuote, CommitteeSection } from '../../../api/procurement/committee.ts';
import { Badge, Button, Card, DataTable, FilterPills, Input, type DataTableColumn } from '../../../design-system/index.ts';
import { formatMoney } from '../../../lib/format/index.ts';
import { draftKey, sectionScore, validScore, weightedTotal, type DraftScores } from '../../../lib/procurement/committeeScoring.ts';
import { deliveryLabel } from '../../../lib/procurement/bidFacts.ts';

type Row = { kind: 'section'; section: CommitteeSection } | { kind: 'criterion'; criterion: CommitteeCriterion };
const sectionLabel: Record<CommitteeSection, string> = { technical: 'Technical', commercial: 'Commercial' };
const ordinal = (rank: number) => `${rank}${rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'}`;

/** True on screens at least `minWidth` wide; true where the browser can't tell (tests, server). */
function useWideScreen(minWidth = 768) {
  const query = `(min-width: ${minWidth}px)`;
  const [wide, setWide] = useState(() => typeof window === 'undefined' || !window.matchMedia || window.matchMedia(query).matches);
  useEffect(() => {
    if (!window.matchMedia) return;
    const list = window.matchMedia(query);
    const update = () => setWide(list.matches);
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return wide;
}

export interface ScoreGridProps {
  assignment: CommitteeMemberAssignment;
  draft: DraftScores;
  onChange: (quote: number, criterion: number, field: 'score' | 'comment', value: string) => void;
  onViewBid: (quote: CommitteeQuote) => void;
}

function ScoreCell({ quote, criterion, draft, onChange }: { quote: CommitteeQuote; criterion: CommitteeCriterion; draft: DraftScores; onChange: ScoreGridProps['onChange'] }) {
  const entry = draft[draftKey(quote.id, criterion.id)];
  const invalid = Boolean(entry?.score) && !validScore(entry!.score);
  return <div className="flex min-w-0 items-start gap-2">
    <div className="w-20 shrink-0">
      <Input size="sm" type="number" min="0" max="100" step="1" inputMode="decimal" className="text-center" placeholder="–"
        aria-label={`${criterion.name} score for ${quote.supplier_name}`} aria-invalid={invalid || undefined}
        value={entry?.score ?? ''} onChange={(event) => onChange(quote.id, criterion.id, 'score', event.target.value)} />
      {invalid && <span className="mt-1 block text-xs text-danger-text">0 to 100</span>}
    </div>
    <Input size="sm" className="min-w-0 flex-1" placeholder={criterion.section === 'technical' ? 'Reason (required)' : 'Reason (optional)'} maxLength={1000}
      aria-label={`${criterion.name} reasons for ${quote.supplier_name}`} required={criterion.section === 'technical'}
      value={entry?.comment ?? ''} onChange={(event) => onChange(quote.id, criterion.id, 'comment', event.target.value)} />
  </div>;
}

/** One bid at a glance: who, how much, the terms, and a clear way into the full bid. */
function BidSummary({ quote, onViewBid }: { quote: CommitteeQuote; onViewBid: ScoreGridProps['onViewBid'] }) {
  return <div className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-line bg-panel p-3 normal-case tracking-normal">
    <div className="min-w-0 space-y-1.5">
      <strong className="block text-sm text-content">{quote.supplier_name}</strong>
      <strong className="block text-lg tabular-nums text-accent-ink">{formatMoney(quote.amount, { currency: quote.currency })}</strong>
      <span className="flex flex-wrap gap-1.5 font-normal">
        <Badge tone="neutral" icon={<LuTruck />}>Supplier delivery: {deliveryLabel(quote)}</Badge>
        <Badge tone="neutral" icon={<LuWallet />}>{quote.payment_terms || 'Payment not stated'}</Badge>
      </span>
    </div>
    <Button variant="outline" size="sm" iconStart={<LuFileText />} onClick={() => onViewBid(quote)} aria-label={`View full bid from ${quote.supplier_name}`}>View full bid</Button>
  </div>;
}

/** Criteria run down, bids run across, so members compare like with like. One bid at a time on a phone. */
export function ScoreGrid({ assignment, draft, onChange, onViewBid }: ScoreGridProps) {
  const { criteria, quotes, technical_weight, commercial_weight } = assignment;
  const wide = useWideScreen();
  const [phoneBid, setPhoneBid] = useState(quotes[0]?.id ?? 0);
  const weightOf = (section: CommitteeSection) => Number(section === 'technical' ? technical_weight : commercial_weight);
  const sections = (['technical', 'commercial'] as const).filter((section) => criteria.some((item) => item.section === section));
  const totals = quotes.map((quote) => ({ quote, total: weightedTotal(draft, quote.id, criteria, technical_weight, commercial_weight) }));
  const ranked = totals.filter((item) => item.total !== null).sort((a, b) => b.total! - a.total!);
  const rankOf = (id: number) => ranked.findIndex((item) => item.quote.id === id) + 1;
  const missingFor = (quote: number) => criteria.filter((item) => !validScore(draft[draftKey(quote, item.id)]?.score ?? '')).length;
  const totalCell = (quote: CommitteeQuote) => {
    const total = totals.find((item) => item.quote.id === quote.id)?.total ?? null;
    if (total === null) { const left = missingFor(quote.id); return <span className="text-sm text-muted">{left} {left === 1 ? 'score' : 'scores'} to go</span>; }
    const rank = rankOf(quote.id);
    return <span className="inline-flex items-center gap-2"><strong className="text-lg tabular-nums text-accent-ink">{total.toFixed(2)}</strong><Badge tone={rank === 1 ? 'success' : 'neutral'}>{ordinal(rank)}</Badge></span>;
  };

  if (!wide) {
    const quote = quotes.find((item) => item.id === phoneBid) ?? quotes[0];
    const index = quotes.indexOf(quote);
    return <Card padding="sm" className="space-y-4">
      <FilterPills label="Bid to score" value={String(quote.id)} onValueChange={(value) => setPhoneBid(Number(value))} options={quotes.map((item) => ({ value: String(item.id), label: item.supplier_name }))} />
      <BidSummary quote={quote} onViewBid={onViewBid} />
      {sections.map((section) => <section key={section} className="space-y-3"><h3 className="m-0 text-xs font-bold uppercase tracking-wide text-muted">{sectionLabel[section]} · {weightOf(section)}%</h3>
        {criteria.filter((item) => item.section === section).map((criterion) => <div key={criterion.id} className="space-y-1.5"><strong className="block text-sm">{criterion.name}</strong><span className="block text-xs text-muted">{evaluationWeight(weightOf(criterion.section), criterion.weight)}%{criterion.guidance ? ` · ${criterion.guidance}` : ''}</span><ScoreCell quote={quote} criterion={criterion} draft={draft} onChange={onChange} /></div>)}
      </section>)}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-3"><span className="text-sm font-semibold">Your total</span>{totalCell(quote)}</div>
      <div className="flex justify-between gap-2">
        <Button variant="outline" size="sm" iconStart={<LuArrowLeft />} disabled={index <= 0} onClick={() => setPhoneBid(quotes[index - 1].id)}>Previous bid</Button>
        <Button variant="outline" size="sm" iconEnd={<LuArrowRight />} disabled={index >= quotes.length - 1} onClick={() => setPhoneBid(quotes[index + 1].id)}>Next bid</Button>
      </div>
    </Card>;
  }

  const rows: Row[] = sections.flatMap((section) => [{ kind: 'section' as const, section }, ...criteria.filter((item) => item.section === section).map((criterion) => ({ kind: 'criterion' as const, criterion }))]);
  const columns: DataTableColumn<Row>[] = [
    { key: 'criterion', className: 'w-56 align-bottom', header: 'Criterion',
      cell: (row) => row.kind === 'section' ? <strong className="text-xs uppercase tracking-wide text-muted">{sectionLabel[row.section]} · {weightOf(row.section)}%</strong>
        : <span><strong className="block text-sm">{row.criterion.name}</strong><span className="block text-xs text-muted">{evaluationWeight(weightOf(row.criterion.section), row.criterion.weight)}%{row.criterion.guidance ? ` · ${row.criterion.guidance}` : ''}</span></span> },
    ...quotes.map((quote): DataTableColumn<Row> => ({
      key: `q${quote.id}`,
      className: 'align-top',
      header: <BidSummary quote={quote} onViewBid={onViewBid} />,
      cell: (row) => {
        if (row.kind === 'section') { const score = sectionScore(draft, quote.id, criteria, row.section); return <span className="text-xs font-semibold tabular-nums text-muted">{score === null ? '' : `${score.toFixed(1)} / 100`}</span>; }
        return <ScoreCell quote={quote} criterion={row.criterion} draft={draft} onChange={onChange} />;
      },
    })),
  ];

  return <DataTable label="Your scores" title="Score each criterion from 0 to 100" countLabel={`Technical ${weightOf('technical')}% · Commercial ${weightOf('commercial')}%`} columns={columns} rows={rows} rowKey={(row) => row.kind === 'section' ? `s-${row.section}` : row.criterion.id}
    totals={[{ key: 'total', label: 'Your total', values: Object.fromEntries(quotes.map((quote) => [`q${quote.id}`, totalCell(quote)])) }]} minWidthClass="min-w-200" />;
}
