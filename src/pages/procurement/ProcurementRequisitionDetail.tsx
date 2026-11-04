import { LuArrowLeft, LuCalendarDays, LuCircleCheck, LuFileText, LuPackage, LuUserRound } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { requestCode } from '../../utils/recordCodes.ts';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });

function date(value?: string | null) {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function ProcurementRequisitionDetail({ record, onBack, onAssign }: { record: RequisitionRecord; onBack: () => void; onAssign: () => void }) {
  const total = record.estimated_total == null ? record.items.reduce((sum, item) => sum + (Number(item.unit_price ?? item.estimated_unit_cost) || 0) * item.quantity, 0) : Number(record.estimated_total);
  const steps = ['Submitted', 'Department review', 'Budget review', 'Approved', 'Procurement'];
  const currentStep = record.status === 'APPROVED' ? 4 : Math.max(0, steps.findIndex((step) => step.toLowerCase().includes(record.current_level_name?.toLowerCase() ?? '')));

  return <section className="space-y-4 rounded-2xl bg-slate-950 p-4 text-slate-100 sm:p-6" aria-label="Procurement requisition details">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><LuArrowLeft size={15}/>Back to requisitions</button><h1 className="m-0 text-lg font-bold">Requisition Review · {requestCode(record.id)}</h1><p className="mb-0 mt-1 text-xs text-slate-400">Review approved requisition details and choose the next procurement action.</p></div>
      <span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-[10px] font-semibold text-emerald-300">{record.status_display || record.status.replaceAll('_', ' ')}</span>
    </header>
    <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Requisition sections">{['Overview', 'Items', 'Specifications', 'Documents', 'Activity'].map((tab, index) => <span key={tab} className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold ${index === 0 ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-400'}`}>{tab}</span>)}</nav>
    <div className="grid gap-3 xl:grid-cols-[1.6fr_1fr]">
      <article className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-[10px] uppercase tracking-wider text-slate-500">Requisition details</p><h2 className="mb-0 mt-1 text-base font-semibold">{record.title || 'Purchase requisition'}</h2></div><span className="rounded bg-slate-800 px-2 py-1 text-[10px]">{record.request_type_display || 'Purchase'}</span></div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">{[
          ['Request ID', requestCode(record.id)], ['Department', record.department_name || '—'], ['Requester', record.requester_name || '—'], ['Procurement unit', record.campus || '—'], ['Submitted', date(record.submitted_at)], ['Required by', date(record.required_date)], ['Estimated value', total ? money.format(total) : '—'], ['Cost centre', record.cost_centre || '—'],
        ].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-950/70 p-3"><dt className="text-[9px] uppercase tracking-wide text-slate-500">{label}</dt><dd className="mb-0 mt-1 text-xs font-medium text-slate-200">{value}</dd></div>)}</dl>
        <div className="mt-4 rounded-lg bg-slate-950/70 p-3"><h3 className="m-0 text-xs font-semibold">Business justification</h3><p className="mb-0 mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-400">{record.justification || 'No justification was provided.'}</p></div>
      </article>
      <aside className="space-y-3">
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 className="m-0 text-sm font-semibold">Approval progress</h2><div className="mt-4 space-y-3">{steps.map((step, index) => <div key={step} className="flex items-center gap-3"><span className={`grid size-6 place-items-center rounded-full ${index < currentStep ? 'bg-emerald-500/20 text-emerald-300' : index === currentStep ? 'bg-violet-500/20 text-violet-300' : 'bg-slate-800 text-slate-500'}`}>{index < currentStep ? <LuCircleCheck size={14}/> : <span className="text-[9px]">{index + 1}</span>}</span><span className={`text-xs ${index <= currentStep ? 'text-slate-200' : 'text-slate-500'}`}>{step}</span></div>)}</div></section>
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 className="m-0 text-sm font-semibold">Request at a glance</h2><div className="mt-3 flex items-center gap-3 rounded-lg bg-slate-950/70 p-3"><LuUserRound size={17} className="text-violet-300"/><div><p className="m-0 text-xs font-medium">{record.requester_name || 'Requester'}</p><p className="m-0 mt-1 text-[10px] text-slate-500">{record.department_name || 'Department not specified'}</p></div></div><p className="mb-0 mt-3 flex items-center gap-2 text-[10px] text-slate-400"><LuCalendarDays size={14}/>Required date: {date(record.required_date)}</p></section>
      </aside>
    </div>
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-4"><div className="mb-3 flex items-center gap-2"><LuPackage size={16} className="text-violet-300"/><h2 className="m-0 text-sm font-semibold">Requested items</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-xs"><thead className="text-[9px] uppercase text-slate-500"><tr>{['Item / specification', 'Quantity', 'Unit cost', 'Line total'].map((heading) => <th key={heading} className="px-2 py-2">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-800">{record.items.map((item, index) => { const unit = Number(item.unit_price ?? item.estimated_unit_cost) || 0; return <tr key={item.id ?? index}><td className="px-2 py-3"><strong className="block font-medium text-slate-200">{item.item_name || item.catalogue_item_name || item.custom_name || 'Requested item'}</strong><span className="text-[10px] text-slate-500">{item.custom_details || item.notes || item.unit || '—'}</span></td><td className="px-2 py-3 text-slate-300">{item.quantity}</td><td className="px-2 py-3 text-slate-300">{unit ? money.format(unit) : '—'}</td><td className="px-2 py-3 text-slate-300">{unit ? money.format(unit * item.quantity) : '—'}</td></tr>; })}{!record.items.length && <tr><td colSpan={4} className="px-2 py-6 text-center text-slate-500">No line items are available.</td></tr>}</tbody></table></div></section>
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="m-0 flex items-center gap-2 text-xs text-slate-400"><LuFileText size={15}/>Review the request and assign a procurement method when ready.</p><button type="button" onClick={onAssign} className="rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300">Assign procurement method</button></section>
  </section>;
}
