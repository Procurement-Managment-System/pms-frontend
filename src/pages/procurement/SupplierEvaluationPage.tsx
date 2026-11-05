import { useState } from 'react';
import { LuDownload } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';

const workflow = ['Requisition', 'Method', 'Sourcing', 'Quotations', 'Evaluation', 'Committee', 'Award', 'PO', 'Delivery', 'GRN'];
const relatedTypes = ['RFQ', 'Requisition', 'Supplier quotations', 'Evaluation history'];

export function SupplierEvaluationPage({ onBack, onNavigateStage }: { onBack: () => void; onNavigateStage: (stage: string) => void }) {
  const [notice, setNotice] = useState('');

  function exportComparison() {
    const rows = [['Evaluation criteria', 'Quotation comparison'], ['Data status', 'Unavailable: no RFQ or quotation evaluation API is registered']];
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
    title="Comparative Quotation Analysis"
    description="Compare supplier bids using evaluation data returned by the procurement system."
    className="procurement-requisitions"
    controls={<><button type="button" onClick={exportComparison} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content transition-colors hover:border-accent hover:bg-accent hover:text-white"><LuDownload size={13}/>Export</button><button type="button" onClick={() => setNotice('Submission is unavailable: the backend has no evaluation submission or committee-routing endpoint. No recommendation was submitted.')} className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent">Submit to Committee</button></>}
  >
    <nav className="grid grid-cols-5 gap-1 border-b border-line bg-surface/30 p-2 sm:grid-cols-10" aria-label="Procurement workflow">
      {workflow.map((stage) => <button key={stage} type="button" aria-current={stage === 'Evaluation' ? 'step' : undefined} onClick={() => onNavigateStage(stage)} className={`rounded-full px-2 py-1.5 text-center text-[9px] font-semibold transition-colors ${stage === 'Evaluation' ? 'bg-amber-500 text-white' : 'bg-surface text-muted hover:bg-accent hover:text-white'}`}>{stage}</button>)}
    </nav>
    {notice && <p role="status" className="m-3 mb-0 rounded-md border border-amber-800 bg-amber-950/40 px-3 py-2 text-[9px] text-amber-200">{notice}</p>}
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="grid gap-3 p-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(250px,.85fr)]">
        <div className="min-w-0 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="bg-surface text-[9px] uppercase tracking-wide text-muted"><tr><th className="px-3 py-3">Criteria</th><th colSpan={3} className="px-3 py-3">Supplier quotation data</th></tr></thead>
            <tbody className="divide-y divide-line"><tr><th className="px-3 py-3 text-content">Comparative evaluation</th><td colSpan={3} className="whitespace-nowrap px-3 py-3 text-muted">Unavailable from the backend</td></tr><tr><th className="px-3 py-3 text-content">Scores and ranking</th><td colSpan={3} className="whitespace-nowrap px-3 py-3 text-muted">No criteria, weights, scores, or ranking endpoint is registered</td></tr></tbody>
          </table>
          <p className="m-0 border-t border-line px-3 py-2 text-[9px] text-muted">No supplier recommendation is calculated or submitted.</p>
        </div>
        <aside className="rounded-lg border border-line bg-surface/30 p-3">
          <h2 className="m-0 text-sm font-bold text-content">Evaluation summary</h2>
          <p className="mb-3 mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted">Recommended supplier</p>
          <strong className="block text-xs font-bold text-muted">Unavailable</strong>
          <div className="mt-3 grid grid-cols-2 gap-3 text-[10px]">
            <div><span className="block text-muted">Total score</span><strong className="text-content">—</strong></div>
            <div><span className="block text-muted">Bid amount</span><strong className="text-content">—</strong></div>
            <div><span className="block text-muted">Technical</span><strong className="text-content">—</strong></div>
            <div><span className="block text-muted">Delivery</span><strong className="text-content">—</strong></div>
          </div>
          <div className="mt-3 rounded-lg border border-line bg-panel p-2.5 text-[10px] text-muted"><strong className="text-content">Evaluation note</strong><p className="mb-0 mt-1">The backend does not currently expose RFQ, quotation, or evaluation data.</p></div>
          <button type="button" onClick={() => setNotice('Submission is unavailable: the backend has no evaluation submission or committee-routing endpoint. No recommendation was submitted.')} className="mt-3 w-full rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent">Submit to Committee</button>
        </aside>
      </div>
      <div className="border-t border-line p-3">
        <h2 className="mb-2 mt-0 text-xs font-bold text-content">Related records</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {relatedTypes.map((type) => <article key={type} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface/30 px-3 py-2"><div><strong className="block text-[10px] text-content">{type}</strong><span className="text-[9px] text-muted">Reference</span></div><span className="rounded-full bg-surface px-2 py-1 text-[8px] font-semibold text-muted">Unavailable</span></article>)}
        </div>
      </div>
      <footer className="flex justify-end border-t border-line bg-surface/30 px-3 py-2"><button type="button" onClick={onBack} className="rounded-md px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-accent hover:text-white">Back to quotations</button></footer>
    </section>
  </DashboardPageLayout>;
}
