import { useState } from 'react';
import { LuArrowLeft, LuDownload, LuFileText, LuMessageSquare, LuSend } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import { ProcurementWorkflowStages } from '../../components/procurement/ProcurementWorkflowStages.tsx';
import type { SupplierQuotation } from './SupplierQuotationsPage.tsx';

const money = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });

const sampleItems = [
  { name: 'A4 copier paper, 80gsm (ream)', quantity: 40, unitPrice: 22_000 },
  { name: 'Stapler, heavy duty', quantity: 10, unitPrice: 15_000 },
  { name: 'Ballpoint pens, box of 50', quantity: 20, unitPrice: 12_500 },
  { name: 'File folders, pack of 25', quantity: 30, unitPrice: 11_000 },
  { name: 'Marker pens, set of 4', quantity: 10, unitPrice: 3_000 },
];

const previewDocuments = [
  { name: 'Quotation_KOS_0148.pdf', size: '482 KB' },
  { name: 'Price_schedule.xlsx', size: '36 KB' },
  { name: 'Tax_compliance_certificate.pdf', size: '214 KB' },
];

function comparisonFor(quote: SupplierQuotation, peers: SupplierQuotation[]) {
  const prices = peers.map((item) => item.amount);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const spread = high - low;
  return {
    low,
    high,
    position: spread ? ((quote.amount - low) / spread) * 100 : 50,
    aboveLow: low ? ((quote.amount - low) / low) * 100 : 0,
    label: quote.amount === low ? 'Lowest' : quote.amount === high ? 'Highest' : 'Between',
    tone: quote.amount === low ? 'bg-emerald-500' : quote.amount === high ? 'bg-rose-500' : 'bg-amber-500',
  };
}

function dateLabel(received: string) {
  const [day, month] = received.split(' ');
  return `${day} ${month} 2026`;
}

export function SupplierQuotationDetailsPage({
  quote,
  comparableQuotes,
  onBack,
  onNavigateStage,
}: {
  quote: SupplierQuotation;
  comparableQuotes: SupplierQuotation[];
  onBack: () => void;
  onNavigateStage: (stage: string) => void;
}) {
  const [notice, setNotice] = useState('');
  const isKampalaSample = quote.supplier === 'Kampala Office Supplies';
  const items = isKampalaSample ? sampleItems : [];
  const comparison = comparisonFor(quote, comparableQuotes);
  const itemTotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const receivedDate = dateLabel(quote.received);

  return (
    <DashboardPageLayout
      eyebrow={`Home / Sourcing / Supplier Quotations / ${quote.id}`}
      title="Quotation details"
      description={`Full details of the quotation received from ${quote.supplier}.`}
      className="procurement-requisitions"
      controls={(
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuArrowLeft size={13}/>Back to list</button>
          <button type="button" onClick={() => setNotice('Clarification requests are not connected to the backend yet. No message was sent.')} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuMessageSquare size={13}/>Request clarification</button>
          <button type="button" onClick={() => onNavigateStage('Evaluation')} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95">Proceed to Evaluation<LuSend size={13}/></button>
        </div>
      )}
    >
      <ProcurementWorkflowStages activeLabel="Quotations" navigate={() => onBack()} onStageClick={(stage) => onNavigateStage(stage)} />
      {notice && <p className="m-0 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200" role="status">{notice}</p>}
      <p className="m-0 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[10px] text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">Quotation detail is a frontend preview. Supplier documents, clarification, and activity records are not connected to a backend quotation service.</p>

      <section className="grid gap-4 rounded-xl border border-line bg-panel p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" aria-label="Quotation summary">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/40 bg-accent/10 text-xs font-bold text-accent">{quote.supplier.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold text-content">{quote.supplier}</h2><span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${quote.status === 'Completed' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>{quote.status}</span></div>
            <p className="mb-0 mt-1 text-[10px] text-muted">{quote.id} · Received {receivedDate} · Valid until {isKampalaSample ? '04 Dec 2026' : `${quote.validity} validity`}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-[9px] text-muted"><span className="rounded-full bg-surface px-2.5 py-1">{quote.delivery} delivery</span><span className="rounded-full bg-surface px-2.5 py-1">{quote.validity} validity</span><span className="rounded-full bg-surface px-2.5 py-1">{isKampalaSample ? '3 preview documents' : 'Documents unavailable'}</span></div>
          </div>
        </div>
        <div className="border-t border-line pt-3 text-left sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0 sm:text-right">
          <span className="block text-[9px] font-semibold uppercase tracking-wide text-muted">Total quoted amount</span>
          <strong className="mt-1 block whitespace-nowrap text-xl font-bold text-content">UGX {money.format(quote.amount)}</strong>
          {comparableQuotes.length > 1 && <span className={`mt-1 block text-[10px] font-semibold ${comparison.label === 'Lowest' ? 'text-emerald-600 dark:text-emerald-300' : comparison.label === 'Highest' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}`}>{comparison.label} offer · {comparison.aboveLow.toFixed(1)}% above lowest</span>}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(260px,.9fr)]">
        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Quoted items">
          <header className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="m-0 text-sm font-bold text-content">Quoted items</h2><span className="text-[10px] text-muted">{items.length || '—'} items</span></header>
          {items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-xs"><thead className="bg-surface text-[9px] font-semibold uppercase tracking-wide text-muted"><tr>{['Item', 'Qty', 'Unit price (UGX)', 'Line total (UGX)'].map((heading) => <th key={heading} className="px-3 py-2.5">{heading}</th>)}</tr></thead><tbody className="divide-y divide-line">{items.map((item) => <tr key={item.name} className="text-content"><td className="px-3 py-2.5 font-medium">{item.name}</td><td className="px-3 py-2.5">{item.quantity}</td><td className="px-3 py-2.5">{money.format(item.unitPrice)}</td><td className="px-3 py-2.5 text-right">{money.format(item.quantity * item.unitPrice)}</td></tr>)}</tbody><tfoot className="border-t border-line bg-surface/40"><tr><th colSpan={3} className="px-3 py-3 text-left text-xs font-bold text-content">Total (VAT inclusive)</th><td className="px-3 py-3 text-right text-sm font-bold text-content">{money.format(itemTotal)}</td></tr></tfoot></table></div> : <p className="m-0 p-5 text-xs text-muted">The itemized quotation schedule is not available in the preview data.</p>}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Price comparison">
          <h2 className="m-0 text-sm font-bold text-content">Price comparison</h2>
          <p className="mb-3 mt-1 text-[10px] text-muted">{comparableQuotes.length} completed quotations · same requisition</p>
          <div className="grid gap-3">{comparableQuotes.map((peer) => {
            const peerComparison = comparisonFor(peer, comparableQuotes);
            const isSelected = peer.supplier === quote.supplier;
            return <article key={peer.supplier} className="min-w-0">
              <div className="flex items-start justify-between gap-2 text-[10px]"><div className="min-w-0"><strong className="block truncate text-content">{peer.supplier}</strong><span className={`font-semibold ${peerComparison.label === 'Lowest' ? 'text-emerald-600 dark:text-emerald-300' : peerComparison.label === 'Highest' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}`}>{peerComparison.label}{isSelected ? ' · This quote' : ''}</span></div><div className="shrink-0 text-right"><strong className="text-content">UGX {money.format(peer.amount)}</strong><span className="block text-muted">{peerComparison.aboveLow.toFixed(1)}% above low</span></div></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface" role="img" aria-label={`${peer.supplier}: ${peerComparison.label} offer`}><div className={`h-full rounded-full ${peerComparison.tone}`} style={{ width: `${Math.max(5, peerComparison.position)}%` }}/></div>
            </article>;
          })}</div>
          {comparableQuotes.length < 2 && <p className="mb-0 mt-3 text-[10px] text-muted">Price comparison appears after another quotation is received.</p>}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Commercial terms"><h2 className="mb-3 mt-0 text-sm font-bold text-content">Commercial terms</h2><dl className="grid gap-2.5 text-xs">{[['Delivery time', quote.delivery], ['Validity', quote.validity], ['Payment terms', isKampalaSample ? 'Net 30 days' : 'Not provided'], ['Warranty', isKampalaSample ? '12 months' : 'Not provided'], ['Delivery location', isKampalaSample ? 'Main Campus store' : 'Not provided']].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-line/70 pb-2 last:border-0 last:pb-0"><dt className="text-muted">{label}</dt><dd className="m-0 text-right font-semibold text-content">{value}</dd></div>)}</dl></section>

        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Quotation documents"><header className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="m-0 text-sm font-bold text-content">Documents</h2><span className="text-[10px] text-muted">{isKampalaSample ? '3 preview files' : 'Unavailable'}</span></header>{isKampalaSample ? <ul className="m-0 grid list-none gap-1 p-2">{previewDocuments.map((document) => <li key={document.name} className="flex items-center gap-2 rounded-lg px-2 py-2"><LuFileText size={17} className="shrink-0 text-accent"/><div className="min-w-0 flex-1"><strong className="block truncate text-[10px] text-content">{document.name}</strong><span className="text-[9px] text-muted">{document.size} · preview only</span></div><button type="button" disabled title="Preview file is not connected to a stored document" className="inline-flex items-center gap-1 text-[9px] font-semibold text-muted disabled:cursor-not-allowed"><LuDownload size={12}/>Download</button></li>)}</ul> : <p className="m-0 p-4 text-xs text-muted">No document metadata is available for this quotation preview.</p>}</section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Quotation activity"><h2 className="mb-3 mt-0 text-sm font-bold text-content">Activity log</h2><ol className="m-0 grid list-none gap-3 p-0">{[['Quotation received', `${receivedDate} · via supplier portal`], ...(quote.opened ? [['Opened by Procurement Officer', '05 Nov 2026, 10:40']] : []), ...(comparableQuotes.length > 1 ? [['Price comparison generated', '05 Nov 2026, 10:41']] : [])].map(([title, detail], index) => <li key={title} className="flex gap-2.5"><span className={`mt-1 size-2 shrink-0 rounded-full ${index === 0 ? 'bg-accent' : 'bg-muted/40'}`}/><div><strong className="block text-[10px] text-content">{title}</strong><span className="text-[9px] text-muted">{detail}</span></div></li>)}</ol></section>
      </div>
    </DashboardPageLayout>
  );
}
