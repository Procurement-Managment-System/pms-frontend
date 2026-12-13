import { useEffect, useMemo, useState } from 'react';
import { LuArrowLeft, LuExternalLink, LuLock, LuRefreshCw } from 'react-icons/lu';
import { ApiError } from '../../api/client.ts';
import { evaluationsApi, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import { ProcurementWorkflowStages } from '../../components/procurement/ProcurementWorkflowStages.tsx';
import { SupplierQuotationDetailsPage } from './SupplierQuotationDetailsPage.tsx';
import { formatAmount, formatDate, formatDateTime } from '../../lib/format/index.ts';
import { DataTable } from '../../components/data/index.ts';
import { Badge, Button, SearchInput, SearchableSelect } from '../../design-system/ui/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { comparePrices, deliveryLabel, quoteStatusLabel, quoteStatusTone, type PriceComparison, type QuotationRow } from '../../lib/procurement/quotes.ts';

type QuoteTab = 'Opened' | 'Sealed';

type SealedRow = { solicitation: ProcurementSolicitationRecord; opensAt: string };
type OpenedRow = QuotationRow & { comparison: PriceComparison | null };

/** Responses stay sealed until the closing time and, for tenders, the opening time. */
function opensAt(solicitation: ProcurementSolicitationRecord) {
  const closing = new Date(solicitation.closing_at).getTime();
  const opening = solicitation.opening_at ? new Date(solicitation.opening_at).getTime() : 0;
  return opening > closing ? solicitation.opening_at! : solicitation.closing_at;
}

export function SupplierQuotationsPage({ onBack, onNavigateStage, requisitionView = false }: { onBack: () => void; onNavigateStage: (stage: string) => void; requisitionView?: boolean }) {
  const [tab, setTab] = useState<QuoteTab>('Opened');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [quotations, setQuotations] = useState<QuotationRow[]>([]);
  const [sealed, setSealed] = useState<SealedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<QuotationRow | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const solicitations = (await evaluationsApi.listSolicitations(controller.signal)).filter((item) => item.status === 'PUBLISHED');
        const now = Date.now();
        const sealedRows: SealedRow[] = [];
        const opened: QuotationRow[] = [];
        const problems: string[] = [];
        await Promise.all(solicitations.map(async (solicitation) => {
          const opening = opensAt(solicitation);
          if (solicitation.effective_status !== 'CLOSED' || new Date(opening).getTime() > now) {
            sealedRows.push({ solicitation, opensAt: opening });
            return;
          }
          try {
            const quotes = await evaluationsApi.listQuotes(solicitation.id, controller.signal);
            opened.push(...quotes.map((quote) => ({ quote, solicitation })));
          } catch (reason) {
            if (reason instanceof ApiError && reason.status === 403) sealedRows.push({ solicitation, opensAt: opening });
            else if (!controller.signal.aborted) problems.push(`${solicitation.reference || requestCode(solicitation.requisition)}: ${reason instanceof Error ? reason.message : 'quotations could not be loaded.'}`);
          }
        }));
        if (controller.signal.aborted) return;
        opened.sort((a, b) => new Date(b.quote.submitted_at).getTime() - new Date(a.quote.submitted_at).getTime());
        sealedRows.sort((a, b) => new Date(a.opensAt).getTime() - new Date(b.opensAt).getTime());
        setQuotations(opened);
        setSealed(sealedRows);
        setError(problems.length ? `Some quotations could not be loaded. ${problems.join(' ')}` : '');
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Supplier quotations could not be loaded.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [reloadKey]);

  const peersBySolicitation = useMemo(() => {
    const groups = new Map<number, SupplierQuoteRecord[]>();
    for (const row of quotations) groups.set(row.solicitation.id, [...(groups.get(row.solicitation.id) ?? []), row.quote]);
    return groups;
  }, [quotations]);

  const term = search.trim().toLowerCase();
  const rows = quotations.filter(({ quote, solicitation }) =>
    (statusFilter === 'all' || quote.status === statusFilter)
    && (!term || `${requestCode(solicitation.requisition)} ${solicitation.reference} ${solicitation.requisition_title} ${quote.supplier_name} ${quote.reference ?? ''}`.toLowerCase().includes(term)));
  const sealedRows = sealed.filter(({ solicitation }) =>
    !term || `${requestCode(solicitation.requisition)} ${solicitation.reference} ${solicitation.requisition_title}`.toLowerCase().includes(term));

  async function openQuotation(row: QuotationRow) {
    let negotiations = row.quote.negotiations ?? [];
    try {
      negotiations = await evaluationsApi.quoteNegotiations(row.quote.id);
    } catch {
      // Keep the history from the quotation list if the latest-history request is unavailable.
    }
    setSelected({
      quote: { ...row.quote, negotiations },
      solicitation: row.solicitation,
    });
  }

  if (selected) return <SupplierQuotationDetailsPage
    row={selected}
    peers={peersBySolicitation.get(selected.solicitation.id) ?? [selected.quote]}
    onBack={() => setSelected(null)}
    onNavigateStage={onNavigateStage}
  />;

  const tabs: [QuoteTab, number][] = [['Opened', quotations.length], ['Sealed', sealed.length]];
  const toolbar = <div className="grid gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-[190px] flex-1"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by request, RFQ, supplier…" aria-label="Search supplier quotations" /></div>
      {tab === 'Opened' && <label className="flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-2 text-[10px] text-muted"><span>Status</span><SearchableSelect aria-label="Filter quotations by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="bg-transparent text-xs text-content"><option value="all">All statuses</option>{Object.entries(quoteStatusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SearchableSelect></label>}
    </div>
    <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Quotation visibility">
      {tabs.map(([item, total]) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${tab === item ? 'border-accent text-accent' : 'border-transparent text-muted hover:border-accent/50 hover:text-accent'}`}>{item} <span className="ml-1 text-[10px]">({total})</span></button>)}
    </div>
    <p className="m-0 text-[10px] text-muted">{tab === 'Opened' ? 'Price bars compare quotations received for the same RFQ or tender. Green marks the lowest offer; red marks the highest.' : 'Supplier responses to these RFQs and tenders can’t be read until they open.'}</p>
  </div>;
  const backButton = <Button variant="ghost" size="sm" iconStart={<LuArrowLeft aria-hidden="true" />} onClick={onBack}>Back to requisitions</Button>;

  return <DashboardPageLayout
    eyebrow={requisitionView ? 'Home / Requisitions / Quotations' : 'Home / Sourcing / Supplier Quotations'}
    title="Supplier Quotations"
    description="Quotations received for each RFQ or tender. Responses stay sealed until the closing and opening times."
    className="procurement-requisitions"
    controls={<button type="button" onClick={() => { setLoading(true); setError(''); setReloadKey((value) => value + 1); }} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface disabled:opacity-60"><LuRefreshCw size={13} aria-hidden="true"/>Refresh</button>}
  >
    <ProcurementWorkflowStages activeLabel="Quotations" navigate={() => onBack()} onStageClick={(label) => onNavigateStage(label)} />
    {error && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
    {tab === 'Opened' ? <DataTable<OpenedRow>
      label="Supplier quotations"
      minWidthClass="min-w-240"
      loading={loading}
      toolbar={toolbar}
      rows={rows.map((row) => ({ ...row, comparison: comparePrices(row.quote, peersBySolicitation.get(row.solicitation.id) ?? []) }))}
      rowKey={({ quote }) => quote.id}
      empty={{ title: quotations.length ? 'No quotations match this view.' : 'No quotations have been opened yet.', description: quotations.length ? undefined : 'Quotations appear here after an RFQ or tender closes.' }}
      summary={`${rows.length} quotation${rows.length === 1 ? '' : 's'}`}
      footerNote={backButton}
      columns={[
        { key: 'requisition', header: 'Request / RFQ', className: 'whitespace-nowrap', cell: ({ solicitation }) => <><strong className="block">{requestCode(solicitation.requisition)}</strong><span className="text-[10px] text-muted">{solicitation.reference}</span></> },
        { key: 'supplier', header: 'Supplier', cell: ({ quote }) => quote.supplier_name },
        { key: 'amount', header: 'Quoted amount', align: 'end', className: 'whitespace-nowrap', cell: ({ quote }) => `${quote.currency} ${formatAmount(quote.amount)}` },
        { key: 'comparison', header: 'Price comparison', className: 'min-w-38', cell: ({ comparison }) => comparison ? <div className="space-y-1" title={`${comparison.label} for this RFQ; ${comparison.spread.toFixed(1)}% above its lowest offer`}>
          <div className="flex items-center justify-between gap-2 text-[9px]">
            <span className={`font-semibold ${comparison.label === 'Lowest' ? 'text-emerald-600 dark:text-emerald-300' : comparison.label === 'Highest' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}`}>{comparison.label}</span>
            <span className="text-muted">{comparison.spread.toFixed(1)}% above low</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface" role="img" aria-label={`${comparison.label} quotation price, ${comparison.spread.toFixed(1)} percent above the lowest quote`}>
            <div className={`h-full rounded-full ${comparison.tone}`} style={{ width: `${Math.max(5, comparison.position)}%` }}/>
          </div>
        </div> : <span className="text-[9px] text-muted">Only quotation received</span> },
        { key: 'delivery', header: 'Delivery', className: 'text-muted', cell: ({ quote }) => deliveryLabel(quote) },
        { key: 'validity', header: 'Valid until', className: 'whitespace-nowrap text-muted', cell: ({ quote }) => formatDate(quote.valid_until) },
        { key: 'status', header: 'Status', cell: ({ quote }) => <Badge tone={quoteStatusTone(quote.status)}>{quoteStatusLabel[quote.status] ?? quote.status}</Badge> },
        { key: 'received', header: 'Received', className: 'whitespace-nowrap text-muted', cell: ({ quote }) => formatDate(quote.submitted_at) },
        { key: 'action', header: 'Action', cell: (row) => <Button size="sm" iconEnd={<LuExternalLink aria-hidden="true" />} onClick={() => void openQuotation(row)} aria-label={`View ${row.quote.supplier_name} quotation for ${requestCode(row.solicitation.requisition)}`}>View</Button> },
      ]}
    /> : <DataTable<SealedRow>
      label="Sealed RFQs and tenders"
      minWidthClass="min-w-160"
      loading={loading}
      toolbar={toolbar}
      rows={sealedRows}
      rowKey={({ solicitation }) => solicitation.id}
      empty={{ title: 'No sealed RFQs or tenders.' }}
      summary={`${sealedRows.length} sealed`}
      footerNote={backButton}
      columns={[
        { key: 'requisition', header: 'Request / RFQ', className: 'whitespace-nowrap', cell: ({ solicitation }) => <><strong className="block">{requestCode(solicitation.requisition)}</strong><span className="text-[10px] text-muted">{solicitation.reference}</span></> },
        { key: 'title', header: 'Title', cell: ({ solicitation }) => solicitation.title || solicitation.requisition_title },
        { key: 'closing', header: 'Closes', className: 'whitespace-nowrap text-muted', cell: ({ solicitation }) => formatDateTime(solicitation.closing_at) },
        { key: 'opens', header: 'Responses open', className: 'whitespace-nowrap', cell: ({ opensAt: opening }) => <span className="inline-flex items-center gap-1.5"><LuLock size={12} aria-hidden="true"/>{formatDateTime(opening)}</span> },
      ]}
    />}
  </DashboardPageLayout>;
}
