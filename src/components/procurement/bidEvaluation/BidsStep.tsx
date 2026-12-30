import { useState } from 'react';
import { LuArrowRight, LuPlay } from 'react-icons/lu';
import type { ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../../api/procurement/evaluations.ts';
import { Badge, Button, Card, EmptyState } from '../../../design-system/ui/index.ts';
import { initials } from '../../../design-system/ui/Avatar/initials.ts';
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format/index.ts';
import { lowestAmount, quoteAmount } from '../../../lib/procurement/officerEvaluation.ts';
import { quoteStatusLabel } from '../../../lib/procurement/quotes.ts';
import { bidFacts } from '../../../lib/procurement/bidFacts.ts';
import { BidDetailsDrawer } from './BidDetails.tsx';

export interface BidsStepProps {
  solicitation: ProcurementSolicitationRecord | null;
  quotes: SupplierQuoteRecord[];
  loading: boolean;
  error: string;
  committee?: boolean;
  direct?: boolean;
  starting: boolean;
  onStart: () => void;
  onNext: () => void;
}

function comparison(quote: SupplierQuoteRecord, lowest: number | null) {
  const amount = quoteAmount(quote);
  if (!lowest || !(amount > 0)) return null;
  if (amount === lowest) return <Badge tone="success">Lowest price</Badge>;
  return <Badge>+{(((amount - lowest) / lowest) * 100).toFixed(1)}% vs lowest</Badge>;
}

/** Step 1: what came in. Each bid is a card; "Start evaluation" opens them all. */
export function BidsStep({ committee, direct, solicitation, quotes, loading, error, starting, onStart, onNext }: BidsStepProps) {
  const [viewing, setViewing] = useState<SupplierQuoteRecord | null>(null);
  const unopened = !direct && quotes.some((quote) => quote.status === 'SUBMITTED');
  const lowest = lowestAmount(quotes);

  return <Card as="section" aria-labelledby="bids-heading" className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="bids-heading" className="m-0 text-base font-bold">{direct ? 'Supplier response' : 'Bids received'}</h2><p className="mb-0 mt-1 text-sm text-muted">{direct ? 'Review the supplier terms before choosing a purchase order or contract.' : unopened ? 'Opening the bids moves them to “Under evaluation” and tells each supplier.' : 'All bids are open for evaluation.'}</p></div>
      {unopened && <Button iconStart={<LuPlay />} loading={starting} onClick={onStart}>Start evaluation</Button>}
    </div>
    {error && <p role="alert" className="m-0 rounded-card border border-danger-border bg-danger-bg p-3 text-sm text-danger-text">{error}</p>}
    {loading ? <p role="status" className="m-0 text-sm text-muted">Loading the bids…</p>
      : !solicitation ? <EmptyState title="No closed RFQ yet" description="Bids can be reviewed once this requisition's RFQ or tender has been published and its closing date has passed." />
        : quotes.length === 0 ? <EmptyState title="No bids received" description={`Nobody bid on ${solicitation.reference} before it closed.`} />
          : <ul className="mt-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
            {quotes.map((quote) => <li key={quote.id} className="flex flex-col overflow-hidden rounded-card border border-line bg-panel shadow-card">
              <div className="flex items-center gap-3 px-4 pt-4">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-accent-soft text-sm font-bold text-accent-ink">{initials(quote.supplier_name)}</span>
                <div className="min-w-0"><strong className="block truncate text-sm font-bold">{quote.supplier_name}</strong><span className="block text-xs text-muted">Submitted {formatDateTime(quote.submitted_at)}</span></div>
              </div>
              <div className="mx-4 mt-3 flex flex-wrap items-start justify-between gap-2 rounded-card bg-surface p-3">
                <div><span className="block text-xs font-semibold uppercase tracking-wide text-muted">Bid amount</span><strong className="mt-0.5 block text-xl font-bold tabular-nums">{formatMoney(quote.amount, { currency: quote.currency })}</strong></div>
                {comparison(quote, lowest)}
              </div>
              <dl className="mx-4 mt-3 grid grid-cols-2 gap-2">
                {bidFacts(quote).slice(0, 2).map((fact, index) => <div key={fact.label} className={index ? 'border-l border-line pl-2' : undefined}><dt className="text-xs text-muted">{fact.label}</dt><dd className="m-0 mt-0.5 truncate text-sm font-semibold">{fact.value}</dd></div>)}
              </dl>
              <p className="mx-4 mb-0 mt-3 line-clamp-2 flex-1 text-sm text-muted">{quote.response}</p>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                <span className="text-xs text-muted">{quoteStatusLabel[quote.status] ?? quote.status}{quote.valid_until ? ` · valid to ${formatDate(quote.valid_until)}` : ''}</span>
                <Button variant="ghost" size="sm" iconEnd={<LuArrowRight />} onClick={() => setViewing(quote)} aria-label={`View the bid from ${quote.supplier_name}`}>View bid</Button>
              </div>
            </li>)}
          </ul>}
    {!direct && !unopened && quotes.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <p className="m-0 text-xs text-muted">{committee ? 'Committee members will score the bids independently.' : 'Compare and score all bids together.'}</p>
      <Button variant="outline" iconEnd={<LuArrowRight />} onClick={onNext}>{committee ? 'Continue to committee' : 'Score bids'}</Button>
    </div>}
    <BidDetailsDrawer bid={viewing} onClose={() => setViewing(null)} />
  </Card>;
}
