import { csvCell } from '../../api/reports/spreadsheetCells.ts';
import { useEffect, useMemo, useState } from 'react';
import { LuDownload, LuRefreshCw } from 'react-icons/lu';
import { evaluationsApi, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import { ProcurementWorkflowStages } from '../../components/procurement/ProcurementWorkflowStages.tsx';
import { requestCode } from '../../utils/recordCodes.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { Select } from '../../design-system/ui/index.ts';

type Comparison = { solicitation: ProcurementSolicitationRecord; quotes: SupplierQuoteRecord[] };

export function SupplierEvaluationPage({ onBack, onNavigateStage }: { onBack: () => void; onNavigateStage: (stage: string) => void }) {
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void evaluationsApi.listSolicitations(controller.signal)
      .then(async (solicitations) => {
        const closed = solicitations.filter((item) => item.effective_status === 'CLOSED');
        const result = await Promise.all(closed.map(async (solicitation) => ({
          solicitation,
          quotes: await evaluationsApi.listQuotes(solicitation.id, controller.signal),
        })));
        if (!controller.signal.aborted) {
          setComparisons(result);
          setSelectedId((current) => current && result.some((item) => item.solicitation.id === current) ? current : result[0]?.solicitation.id ?? null);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Closed solicitations and supplier quotations could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const comparison = useMemo(() => comparisons.find((item) => item.solicitation.id === selectedId) ?? null, [comparisons, selectedId]);
  const quotes = comparison?.quotes ?? [];
  const lineKeys = [...new Set(quotes.flatMap((quote) => quote.lines?.map((line) => line.line_key) ?? []))];
  const rankedQuotes = [...quotes].sort((a, b) => Number(a.amount) - Number(b.amount));

  function exportComparison() {
    const solicitation = comparison?.solicitation;
    const rows = [
      ['Requisition', 'Rank', 'Supplier', 'Quote amount', 'Currency', ...lineKeys.map((key) => `Item ${key}`), 'Delivery date', 'Delivery terms', 'Payment terms', 'Submitted', 'Supplier response'],
      ...rankedQuotes.map((quote) => [
        solicitation ? requestCode(solicitation.requisition) : '', quote.status === 'AWARDED' ? 'Awarded' : `#${rankedQuotes.indexOf(quote) + 1}`, quote.supplier_name, quote.amount,
        quote.currency, ...lineKeys.map((key) => quote.lines?.find((line) => line.line_key === key)?.line_total ?? ''), quote.delivery_date ?? '', quote.delivery_terms ?? '', quote.payment_terms ?? '', quote.submitted_at, quote.response,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `quotation-comparison-${solicitation ? requestCode(solicitation.requisition) : 'closed-bids'}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <DashboardPageLayout
    eyebrow="Home / Sourcing / Comparative Evaluation"
    title="Bid Evaluation"
    description="Review supplier responses and quoted prices for closed RFQs and RFPs."
    className="procurement-requisitions"
    controls={<><button type="button" onClick={exportComparison} disabled={!quotes.length} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content transition-colors hover:border-accent hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-50"><LuDownload size={13}/>Export</button><button type="button" onClick={() => onNavigateStage('Committee')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:opacity-90">Open Bid Evaluation</button></>}
  >
    <ProcurementWorkflowStages activeLabel="Evaluation" navigate={() => onBack()} onStageClick={(stage) => onNavigateStage(stage)} />
    {error && <p role="alert" className="m-3 mb-0 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line p-4">
        <label className="block min-w-[260px] flex-1 text-xs font-semibold text-muted">Closed solicitation
          <Select value={selectedId ?? ''} onChange={(event) => setSelectedId(event.target.value ? Number(event.target.value) : null)} disabled={loading || !comparisons.length} className="mt-1.5 w-full">
            {comparisons.length === 0 && <option value="">{loading ? 'Loading closed solicitations…' : 'No closed solicitations'}</option>}
            {comparisons.map(({ solicitation }) => <option key={solicitation.id} value={solicitation.id}>{requestCode(solicitation.requisition)} · {solicitation.requisition_title} · {solicitation.kind}</option>)}
          </Select>
        </label>
        <button type="button" onClick={() => onNavigateStage('Committee')} className="rounded-lg border border-line bg-surface px-3 py-2.5 text-xs font-semibold text-content hover:border-accent">Continue to Bid Evaluation</button>
      </div>
      {loading ? <p role="status" className="p-10 text-center text-sm text-muted"><LuRefreshCw className="mr-2 inline animate-spin" size={15}/>Loading closed bids…</p> : !comparison ? <div className="p-10 text-center"><h2 className="m-0 text-base font-bold">No closed solicitations to compare</h2><p className="mb-0 mt-2 text-sm text-muted">Supplier quotations become available for review after an RFQ/RFP closing date has passed.</p></div> : <>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
          <div className="rounded-lg bg-surface p-3"><span className="block text-xs text-muted">Requisition</span><strong className="text-sm">{requestCode(comparison.solicitation.requisition)} · {comparison.solicitation.requisition_title}</strong></div>
          <div className="rounded-lg bg-surface p-3"><span className="block text-xs text-muted">Solicitation</span><strong className="text-sm">{comparison.solicitation.kind} · Closed {formatDate(comparison.solicitation.closing_at)}</strong></div>
          <div className="rounded-lg bg-surface p-3"><span className="block text-xs text-muted">Responses received</span><strong className="text-sm">{quotes.length}</strong></div>
        </div>
        <div className="overflow-x-auto p-4">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-3">Rank</th><th className="px-3 py-3">Supplier</th><th className="px-3 py-3">Quoted total</th>{lineKeys.map((key) => <th key={key} className="px-3 py-3">Item {key}</th>)}<th className="px-3 py-3">Delivery</th><th className="px-3 py-3">Payment terms</th><th className="px-3 py-3">Submitted</th><th className="px-3 py-3">Supplier response</th></tr></thead>
            <tbody className="divide-y divide-line">{rankedQuotes.map((quote, index) => <tr key={quote.id} className="align-top"><td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${index === 0 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200' : 'bg-surface text-muted'}`}>{index === 0 ? 'Lowest' : `#${index + 1}`}</span></td><td className="px-3 py-3 font-semibold">{quote.supplier_name}</td><td className="whitespace-nowrap px-3 py-3 font-semibold">{formatMoney(quote.amount, { currency: quote.currency })}</td>{lineKeys.map((key) => { const line = quote.lines?.find((item) => item.line_key === key); return <td key={key} className="whitespace-nowrap px-3 py-3 text-right">{line ? formatMoney(line.line_total, { currency: quote.currency }) : '—'}</td>; })}<td className="px-3 py-3 text-xs text-muted">{quote.delivery_date ? formatDate(quote.delivery_date) : quote.delivery_days ? `${quote.delivery_days} days` : '—'}{quote.delivery_terms && <div className="mt-1">{quote.delivery_terms}</div>}</td><td className="px-3 py-3 text-xs text-muted">{quote.payment_terms || '—'}</td><td className="whitespace-nowrap px-3 py-3 text-muted">{formatDate(quote.submitted_at)}</td><td className="max-w-xl whitespace-pre-wrap px-3 py-3 text-muted">{quote.response}</td></tr>)}{quotes.length === 0 && <tr><td colSpan={7 + lineKeys.length} className="px-3 py-10 text-center text-sm text-muted">No supplier quotations were received for this solicitation.</td></tr>}</tbody>
          </table>
        </div>
        <p className="m-0 border-t border-line px-4 py-3 text-xs text-muted">Supplier quotes are ranked by total price to support review. Delivery, payment, item prices, and supplier responses are shown for comparison. Complete formal technical and financial scoring and record the conflict declaration before recommending an award.</p>
      </>}
      <footer className="flex justify-end border-t border-line bg-surface/30 px-4 py-3"><button type="button" onClick={onBack} className="rounded-md px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-accent hover:text-white">Back to quotations</button></footer>
    </section>
  </DashboardPageLayout>;
}
