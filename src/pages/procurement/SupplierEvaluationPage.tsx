import { useState } from 'react';
import { LuDownload } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';

const suppliers = ['TechCore Uganda Ltd', 'Eagle Systems Ltd', 'Nexis Computers Ltd'];
const comparisonRows = [
  { label: 'Quoted price (UGX)', values: ['22,000,000', '22,500,000', '24,000,000'] },
  { label: 'Technical compliance', values: ['100%', '85%', '90%'] },
  { label: 'Quality', values: ['90%', '85%', '90%'] },
  { label: 'Delivery period', values: ['14 days', '7 days', '12 days'] },
  { label: 'Warranty', values: ['24 months', '12 months', '18 months'] },
  { label: 'Payment terms', values: ['30 days', '30 days', '45 days'] },
  { label: 'Overall evaluation score', values: ['95.0', '82.0', '90.5'], highlight: true },
];
const relatedRecords = [
  { id: 'REQ-2026-0148', type: 'Requisition', status: 'Approved' },
  { id: 'RFQ-2026-020', type: 'RFQ', status: 'Available' },
  { id: 'SUP-028', type: 'Supplier', status: 'Verified' },
  { id: 'PO-06', type: 'Purchase order', status: 'Completed' },
];

const workflow = ['Requisition', 'Method', 'Sourcing', 'Quotations', 'Evaluation', 'Committee', 'Award', 'PO', 'Delivery', 'GRN'];

export function SupplierEvaluationPage({ onBack, onNavigateStage }: { onBack: () => void; onNavigateStage: (stage: string) => void }) {
  const [submitted, setSubmitted] = useState(false);

  function exportComparison() {
    const rows = [['Evaluation criteria', ...suppliers], ...comparisonRows.map((row) => [row.label, ...row.values])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'comparative-quotation-analysis.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <DashboardPageLayout
    eyebrow="Home / Sourcing / Comparative Evaluation"
    title="Comparative Quotation Analysis – REQ-2026-0148"
    description="Compare responsive bids. The displayed data is not automatically selected."
    className="procurement-requisitions"
    controls={<><button type="button" onClick={exportComparison} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content transition-colors hover:border-accent hover:bg-accent hover:text-white"><LuDownload size={13}/>Export</button><button type="button" onClick={() => setSubmitted(true)} disabled={submitted} className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:cursor-default disabled:opacity-80">{submitted ? 'Submitted to Committee' : 'Submit to Committee'}</button></>}
  >
    <nav className="grid grid-cols-5 gap-1 border-b border-line bg-surface/30 p-2 sm:grid-cols-10" aria-label="Procurement workflow">
        {workflow.map((stage) => <button key={stage} type="button" aria-current={stage === 'Evaluation' ? 'step' : undefined} onClick={() => onNavigateStage(stage)} className={`rounded-full px-2 py-1.5 text-center text-[9px] font-semibold transition-colors ${stage === 'Evaluation' ? 'bg-amber-500 text-white' : 'bg-surface text-muted hover:bg-accent hover:text-white'}`}>{stage}</button>)}
    </nav>
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="grid gap-3 p-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(250px,.85fr)]">
        <div className="min-w-0 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="bg-surface text-[9px] uppercase tracking-wide text-muted"><tr><th className="px-3 py-3">Criteria</th>{suppliers.map((supplier) => <th key={supplier} className="px-3 py-3">{supplier}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {comparisonRows.map((row) => <tr key={row.label} className={`transition-colors hover:bg-accent/10 ${row.highlight ? 'bg-surface font-semibold' : ''}`}><th className="px-3 py-3 text-content">{row.label}</th>{row.values.map((value, index) => <td key={`${row.label}-${suppliers[index]}`} className="whitespace-nowrap px-3 py-3 text-content">{value}</td>)}</tr>)}
            </tbody>
          </table>
          <p className="m-0 border-t border-line px-3 py-2 text-[9px] text-muted">* Legal/financial review can be completed before final award where required.</p>
        </div>
        <aside className="rounded-lg border border-line bg-surface/30 p-3">
          <h2 className="m-0 text-sm font-bold text-content">Evaluation summary</h2>
          <p className="mb-3 mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted">Recommended supplier</p>
          <strong className="block text-xs font-bold text-accent">TechCore Uganda Ltd</strong>
          <div className="mt-3 grid grid-cols-2 gap-3 text-[10px]">
            <div><span className="block text-muted">Total score</span><strong className="text-content">95.0 / 100</strong></div>
            <div><span className="block text-muted">Bid amount</span><strong className="text-content">UGX 22,000,000</strong></div>
            <div><span className="block text-muted">Technical</span><strong className="text-content">100%</strong></div>
            <div><span className="block text-muted">Delivery</span><strong className="text-content">14 days</strong></div>
          </div>
          <div className="mt-3 rounded-lg border border-line bg-panel p-2.5 text-[10px] text-muted"><strong className="text-content">Evaluation note</strong><p className="mb-0 mt-1">Best overall technical quality and price combination.</p></div>
          <button type="button" onClick={() => setSubmitted(true)} disabled={submitted} className="mt-3 w-full rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent disabled:opacity-80">{submitted ? 'Submitted to Committee' : 'Submit to Committee'}</button>
        </aside>
      </div>
      <div className="border-t border-line p-3">
        <h2 className="mb-2 mt-0 text-xs font-bold text-content">Related records</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {relatedRecords.map((record) => <article key={record.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface/30 px-3 py-2 transition-colors hover:border-accent hover:bg-accent/10">
            <div><strong className="block text-[10px] text-content">{record.id}</strong><span className="text-[9px] text-muted">{record.type}</span></div>
            <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[8px] font-semibold text-emerald-700 dark:text-emerald-300">{record.status}</span>
          </article>)}
        </div>
      </div>
      <footer className="flex justify-end border-t border-line bg-surface/30 px-3 py-2"><button type="button" onClick={onBack} className="rounded-md px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-accent hover:text-white">Back to quotations</button></footer>
    </section>
  </DashboardPageLayout>;
}
