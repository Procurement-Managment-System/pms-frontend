import { LuArrowLeft, LuSend } from 'react-icons/lu';
import { evaluationsApi, type SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import { ProcurementWorkflowStages } from '../../components/procurement/ProcurementWorkflowStages.tsx';
import { comparePrices, deliveryLabel, quoteStatusLabel, type QuotationRow } from '../../lib/procurement/quotes.ts';
import { formatAmount, formatDate, formatDateTime, formatMoney } from '../../lib/format/index.ts';
import { DetailItem, DetailList } from '../../components/detail/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { SupplierQuoteNegotiationPanel } from '../../components/procurement/SupplierQuoteNegotiationPanel.tsx';
import { useState } from 'react';

const toneText = (label: string) => label === 'Lowest' ? 'text-emerald-600 dark:text-emerald-300' : label === 'Highest' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300';

export function SupplierQuotationDetailsPage({
  row,
  peers,
  onBack,
  onNavigateStage,
}: {
  row: QuotationRow;
  /** Every quotation received for the same solicitation, including this one. */
  peers: SupplierQuoteRecord[];
  onBack: () => void;
  onNavigateStage: (stage: string) => void;
}) {
  const { quote, solicitation } = row;
  const comparison = comparePrices(quote, peers);
  const lines = quote.lines ?? [];
  const lineTotal = lines.reduce((sum, line) => sum + Number(line.line_total), 0);
  const ranked = [...peers].sort((a, b) => Number(a.amount) - Number(b.amount));
  const code = requestCode(solicitation.requisition);
  const [negotiationPending, setNegotiationPending] = useState(() => quote.negotiations?.[quote.negotiations.length - 1]?.action === 'OFFER');

  return (
    <DashboardPageLayout
      eyebrow={`Home / Sourcing / Supplier Quotations / ${code}`}
      title="Quotation details"
      description={`The quotation ${quote.supplier_name} submitted for ${solicitation.reference || code}.`}
      className="procurement-requisitions"
      controls={(
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuArrowLeft size={13}/>Back to list</button>
          <button type="button" disabled={negotiationPending} title={negotiationPending ? 'Resolve the open price offer before evaluation.' : undefined} onClick={() => onNavigateStage('Evaluation')} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50">Proceed to evaluation<LuSend size={13}/></button>
        </div>
      )}
    >
      <ProcurementWorkflowStages activeLabel="Quotations" navigate={() => onBack()} onStageClick={(stage) => onNavigateStage(stage)} />

      <section className="grid gap-4 rounded-xl border border-line bg-panel p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" aria-label="Quotation summary">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent/10 text-xs font-bold text-accent" aria-hidden="true">{quote.supplier_name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold text-content">{quote.supplier_name}</h2><span className="rounded-full bg-surface px-2.5 py-1 text-[9px] font-semibold text-content">{quoteStatusLabel[quote.status] ?? quote.status}</span></div>
            <p className="mb-0 mt-1 text-[10px] text-muted">{quote.reference ? `${quote.reference} · ` : ''}{code} · {solicitation.reference} · Received {formatDateTime(quote.submitted_at)}</p>
            <p className="mb-0 mt-1 text-[10px] text-muted">{solicitation.title || solicitation.requisition_title}</p>
          </div>
        </div>
        <div className="border-t border-line pt-3 text-left sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0 sm:text-right">
          <span className="block text-[9px] font-semibold uppercase tracking-wide text-muted">Total quoted amount</span>
          <strong className="mt-1 block whitespace-nowrap text-xl font-bold text-content">{formatMoney(quote.amount, { currency: quote.currency })}</strong>
          {comparison && <span className={`mt-1 block text-[10px] font-semibold ${toneText(comparison.label)}`}>{comparison.label} offer · {comparison.spread.toFixed(1)}% above lowest</span>}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(260px,.9fr)]">
        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Quoted items">
          <header className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="m-0 text-sm font-bold text-content">Quoted items</h2><span className="text-[10px] text-muted">{lines.length} item{lines.length === 1 ? '' : 's'}</span></header>
          {lines.length ? <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-xs"><thead className="bg-surface text-[9px] font-semibold uppercase tracking-wide text-muted"><tr><th className="px-3 py-2.5">Item</th><th className="px-3 py-2.5">Qty</th><th className="px-3 py-2.5 text-right">Unit price ({quote.currency})</th><th className="px-3 py-2.5 text-right">Line total ({quote.currency})</th></tr></thead><tbody className="divide-y divide-line">{lines.map((line) => <tr key={line.line_key} className="text-content"><td className="px-3 py-2.5 font-medium">Item {line.line_key}</td><td className="px-3 py-2.5">{line.quantity}</td><td className="px-3 py-2.5 text-right">{formatAmount(line.unit_price)}</td><td className="px-3 py-2.5 text-right">{formatAmount(line.line_total)}</td></tr>)}</tbody><tfoot className="border-t border-line bg-surface/40"><tr><th colSpan={3} className="px-3 py-3 text-left text-xs font-bold text-content">Total</th><td className="px-3 py-3 text-right text-sm font-bold text-content">{formatAmount(lineTotal)}</td></tr></tfoot></table></div> : <p className="m-0 p-5 text-xs text-muted">The supplier quoted a total amount without an item-by-item price schedule.</p>}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Price comparison">
          <h2 className="m-0 text-sm font-bold text-content">Price comparison</h2>
          <p className="mb-3 mt-1 text-[10px] text-muted">{peers.length} quotation{peers.length === 1 ? '' : 's'} received for {solicitation.reference || code}</p>
          {peers.length < 2 ? <p className="m-0 text-[10px] text-muted">This is the only quotation received, so there is nothing to compare it with.</p> : <div className="grid gap-3">{ranked.map((peer) => {
            const peerComparison = comparePrices(peer, peers)!;
            return <article key={peer.id} className="min-w-0">
              <div className="flex items-start justify-between gap-2 text-[10px]"><div className="min-w-0"><strong className="block truncate text-content">{peer.supplier_name}</strong><span className={`font-semibold ${toneText(peerComparison.label)}`}>{peerComparison.label}{peer.id === quote.id ? ' · This quote' : ''}</span></div><div className="shrink-0 text-right"><strong className="text-content">{formatMoney(peer.amount, { currency: peer.currency })}</strong><span className="block text-muted">{peerComparison.spread.toFixed(1)}% above low</span></div></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface" role="img" aria-label={`${peer.supplier_name}: ${peerComparison.label} offer`}><div className={`h-full rounded-full ${peerComparison.tone}`} style={{ width: `${Math.max(5, peerComparison.position)}%` }}/></div>
            </article>;
          })}</div>}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Commercial terms"><h2 className="mb-3 mt-0 text-sm font-bold text-content">Commercial terms</h2><DetailList columns={1}>
          <DetailItem label="Delivery" value={deliveryLabel(quote)} />
          <DetailItem label="Delivery terms" value={quote.delivery_terms || 'Not provided'} />
          <DetailItem label="Payment terms" value={quote.payment_terms || 'Not provided'} />
          <DetailItem label="Valid until" value={formatDate(quote.valid_until, { missing: 'Not provided' })} />
        </DetailList></section>
        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Supplier response"><h2 className="mb-3 mt-0 text-sm font-bold text-content">Supplier response</h2><p className="m-0 whitespace-pre-wrap text-xs text-content">{quote.response}</p>{quote.notes && <><h3 className="mb-1 mt-4 text-xs font-bold text-content">Notes</h3><p className="m-0 whitespace-pre-wrap text-xs text-muted">{quote.notes}</p></>}</section>
      </div>
      <SupplierQuoteNegotiationPanel quoteId={quote.id} amount={quote.amount} originalAmount={quote.original_amount} lines={lines} initialHistory={quote.negotiations} side="PROCUREMENT" canNegotiate={quote.status === 'SUBMITTED' && !quote.negotiations?.some((item) => item.action === 'ACCEPTED')} onPendingChange={setNegotiationPending} onRefreshHistory={() => evaluationsApi.quoteNegotiations(quote.id)} />
    </DashboardPageLayout>
  );
}
