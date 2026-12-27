import { LuArrowLeft, LuCheck, LuCircleAlert, LuFileText } from 'react-icons/lu';
import type { RequisitionApprovalHistory, RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { requisitionAmount } from '../../lib/requisitions/index.ts';
import { Badge } from '../../design-system/ui/index.ts';
import { WorkActivityPanel } from '../../components/shared/WorkActivity.tsx';
import { CurrentHolder } from '../../components/Requests/CurrentHolder.tsx';

export function ProcurementRequisitionDetail({ record, solicitation, history, historyLoading = false, historyError = '', onBack, onAssign }: { record: RequisitionRecord; solicitation?: SolicitationRecord; history?: RequisitionApprovalHistory | null; historyLoading?: boolean; historyError?: string; onBack: () => void; onAssign: () => void }) {
  const total = requisitionAmount(record);
  const approved = record.status === 'APPROVED' || ['RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status);
  const checklist = [
    ['Budget available and committed', record.department_budget?.has_budget == null ? null : Boolean(record.department_budget.has_budget)],
    ['Specification complete', Boolean(record.technical_specifications)],
    ['Approval workflow complete', approved],
    ['Supporting documents attached', record.attachments == null ? null : Boolean(record.attachments.length)],
    ['RFQ / RFP sourcing record', solicitation ? true : false],
  ] as const;
  const historyRows = history?.history ?? [];

  return <section className="space-y-3 rounded-2xl border border-line bg-surface p-3 text-content sm:p-4" aria-label="Procurement requisition review">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><button type="button" onClick={onBack} className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted hover:text-accent"><LuArrowLeft size={13}/>Requisitions</button><h1 className="m-0 text-base font-bold">Requisition Review – {requestCode(record.id)}</h1><p className="mb-0 mt-1 text-xs text-muted">Verify details, budget, specifications, and approvals before assigning the method.</p></div><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-accent">Procurement Officer</span></header>
    <CurrentHolder record={record} />
    <div className="grid gap-3 xl:grid-cols-[1fr_0.75fr]">
      <article className="rounded-xl border border-line bg-panel p-3"><div className="mb-3 flex items-center justify-between"><h2 className="m-0 text-xs font-bold">Requisition Information</h2><Badge>{record.status_display || 'Approved'}</Badge></div><dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">{[
      ['Reference ID', requestCode(record.id)], ['Description', record.title || 'Purchase requisition'], ['Department', record.department_name || '—'], ...(record.section_name ? [['Section', record.section_name]] : []), ['Request type', record.request_type_display || '—'], ['Requested by', record.requester_name || `User ${record.requester}`], ['Quantity', `${record.items.reduce((sum, item) => sum + item.quantity, 0)} units`], ['Estimated value', total ? formatMoney(total) : '—'], ['Required date', formatDate(record.required_date)],
      ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs uppercase tracking-wide text-muted">{label}</dt><dd className="mb-0 mt-1 truncate text-xs font-semibold" title={String(value)}>{value}</dd></div>)}</dl><div className="mt-3 border-t border-line pt-3"><h3 className="m-0 text-xs font-bold">Description</h3><p className="mb-0 mt-1 text-xs leading-4 text-muted">{record.justification || record.items[0]?.custom_details || `Purchase of ${record.title.toLowerCase()} for ${record.department_name || 'the department'}.`}</p></div></article>
      <aside className="rounded-xl border border-line bg-panel p-3"><h2 className="m-0 text-xs font-bold">Review checklist</h2><ul className="mt-3 space-y-2">{checklist.map(([label, done]) => <li key={label} className="flex items-center gap-2 text-xs"><span className={`grid size-4 shrink-0 place-items-center rounded border ${done === true ? 'border-emerald-500/50 bg-emerald-500/10 text-accent' : 'border-amber-500/50 bg-amber-500/10 text-accent'}`}>{done === true ? <LuCheck size={10}/> : <LuCircleAlert size={10}/>}</span><span className={done === true ? 'text-content' : 'text-muted'}>{done == null ? `${label} · not recorded` : label === 'RFQ / RFP sourcing record' && done === false ? 'No RFQ / RFP linked' : label}</span></li>)}</ul></aside>
    </div>
    <section className="rounded-xl border border-line bg-panel p-3" aria-label="Requested items">
      <h2 className="m-0 text-xs font-bold">Items ({record.items.length})</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-120 border-collapse text-left text-xs">
          <thead className="text-xs uppercase tracking-wide text-muted"><tr className="border-b border-line"><th className="py-1.5 pr-3 font-semibold">Item</th><th className="py-1.5 pr-3 text-right font-semibold">Quantity</th><th className="py-1.5 pr-3 font-semibold">Unit</th><th className="py-1.5 pr-3 text-right font-semibold">Unit cost</th><th className="py-1.5 text-right font-semibold">Line total</th></tr></thead>
          <tbody>{record.items.length ? record.items.map((item, index) => { const rawCost = item.unit_price ?? item.estimated_unit_cost; const unitCost = Number(rawCost); const known = rawCost != null && rawCost !== '' && Number.isFinite(unitCost); return <tr key={item.id || index} className="border-b border-line last:border-b-0 align-top"><td className="py-2 pr-3"><strong className="block font-semibold">{item.item_name || item.catalogue_item_name || item.custom_name || 'Item'}</strong>{(item.custom_details || item.notes) && <span className="mt-0.5 block whitespace-pre-line text-muted">{[item.custom_details, item.notes].filter(Boolean).join('\n')}</span>}</td><td className="py-2 pr-3 text-right">{item.quantity}</td><td className="py-2 pr-3">{item.unit || '—'}</td><td className="whitespace-nowrap py-2 pr-3 text-right">{known ? formatMoney(unitCost) : '—'}</td><td className="whitespace-nowrap py-2 text-right font-semibold">{known ? formatMoney(unitCost * item.quantity) : '—'}</td></tr>; }) : <tr><td colSpan={5} className="py-2 text-muted">No items were returned for this request.</td></tr>}</tbody>
        </table>
      </div>
      <h3 className="mb-0 mt-3 border-t border-line pt-3 text-xs font-bold">Technical specifications</h3>
      <p className="mb-0 mt-1 whitespace-pre-line text-xs leading-4 text-muted">{record.technical_specifications?.trim() || 'No technical specifications were provided.'}</p>
    </section>
    <WorkActivityPanel record={record}/>
    <div className="grid gap-3 lg:grid-cols-3">
      <section className="rounded-xl border border-line bg-panel p-3"><h2 className="m-0 text-xs font-bold">Approval History</h2><ol className="mt-3 space-y-2">{historyLoading ? <li className="text-xs text-muted">Loading approval history…</li> : historyError ? <li role="alert" className="text-xs text-rose-600">{historyError}</li> : historyRows.length ? historyRows.map((entry) => <li key={entry.id} className="flex items-start gap-2.5"><span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-emerald-500/15 text-accent"><LuCheck size={10}/></span><span className="min-w-0 flex-1"><strong className="block text-xs">{entry.action.replaceAll('_', ' ')}</strong><small className="block text-xs text-muted">{entry.approver || entry.details || '—'}</small></span><small className="text-xs text-muted">{formatDate(entry.timestamp)}</small></li>) : <li className="text-xs text-muted">No approval history was returned.</li>}</ol></section>
      <section className="rounded-xl border border-line bg-panel p-3"><h2 className="m-0 text-xs font-bold">Supporting Documents</h2><ul className="mt-3 space-y-1.5">{record.attachments?.length ? record.attachments.map((file) => <li key={file.id} className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-2 text-xs"><LuFileText size={12} className="shrink-0 text-accent"/><span className="truncate">{file.original_name}</span></li>) : <li className="text-xs text-muted">Attachments are not shown on this page yet.</li>}</ul></section>
      <section className="flex min-h-40 flex-col rounded-xl border border-line bg-panel p-3"><span className="text-xs uppercase tracking-wide text-muted">Next action</span><h2 className="mb-0 mt-2 text-xs font-bold">{solicitation ? `${solicitation.kind} · ${solicitation.effective_status}` : 'Choose method & prepare sourcing'}</h2><p className="mb-4 mt-1 text-xs leading-4 text-muted">{solicitation ? `Closing ${formatDate(solicitation.closing_at)}. This solicitation is linked to the approved request.` : 'Review the value-band rule, then prepare and publish an RFQ for this approved request.'}</p><button type="button" disabled={Boolean(solicitation && solicitation.status === 'DRAFT' && solicitation.kind !== 'RFQ')} onClick={onAssign} className="mt-auto self-end rounded-lg bg-accent px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">{solicitation ? solicitation.status !== 'DRAFT' ? 'View Sourcing' : solicitation.kind === 'RFQ' ? 'Continue RFQ Draft' : 'RFP draft not editable here' : 'Start Sourcing'}</button></section>
    </div>
  </section>;
}
