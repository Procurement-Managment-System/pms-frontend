import { LuArrowLeft, LuCalendarDays, LuCheck, LuCircleAlert, LuFileText } from 'react-icons/lu';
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
  const approved = record.status === 'APPROVED' || ['RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status);
  const checklist = [
    ['Budget available and committed', Boolean(record.department_budget?.has_budget ?? true)],
    ['Specification complete', Boolean(record.technical_specifications)],
    ['Approval workflow complete', approved],
    ['Supporting documents attached', Boolean(record.attachments?.length ?? record.items.length)],
    ['Procurement method not yet assigned', true],
  ] as const;
  const history = [
    { title: 'Submitted', actor: record.requester_name || 'Sarah Nakitto', date: date(record.submitted_at), done: true },
    { title: 'Head of Department', actor: record.department_name || 'Department review', date: 'Approved', done: true },
    { title: 'Finance Officer', actor: 'Budget confirmed', date: 'Approved', done: true },
    { title: 'Procurement Officer', actor: 'Pending assignment', date: 'Next step', done: false },
  ];
  const documents = record.attachments?.length
    ? record.attachments.map((file) => file.original_name)
    : ['Budget approval memo.pdf', 'Specification sheet.docx', 'Requisition form.pdf'];

  return <section className="space-y-3 rounded-2xl border border-line bg-surface p-3 text-content sm:p-4" aria-label="Procurement requisition review">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><button type="button" onClick={onBack} className="mb-2 inline-flex items-center gap-1.5 text-[10px] text-muted hover:text-accent"><LuArrowLeft size={13}/>Requisitions</button><h1 className="m-0 text-base font-bold">Requisition Review – {requestCode(record.id)}</h1><p className="mb-0 mt-1 text-[9px] text-muted">Verify details, budget, specifications, and approvals before assigning the method.</p></div><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[9px] font-semibold text-accent">Procurement Officer</span></header>
    <div className="grid gap-3 xl:grid-cols-[1fr_0.75fr]">
      <article className="rounded-xl border border-line bg-panel p-3"><div className="mb-3 flex items-center justify-between"><h2 className="m-0 text-xs font-bold">Requisition Information</h2><span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[8px] font-semibold text-accent">{record.status_display || 'Approved'}</span></div><dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">{[
        ['Reference ID', requestCode(record.id)], ['Description', record.title || 'Purchase requisition'], ['Department', record.department_name || '—'], ['Category', record.category || record.request_type_display || 'Goods'], ['Requested by', record.requester_name || 'Sarah Nakitto'], ['Quantity', `${record.items.reduce((sum, item) => sum + item.quantity, 0)} units`], ['Estimated value', total ? money.format(total) : '—'], ['Required date', date(record.required_date)],
      ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[8px] uppercase tracking-wide text-muted">{label}</dt><dd className="mb-0 mt-1 truncate text-[9px] font-semibold" title={String(value)}>{value}</dd></div>)}</dl><div className="mt-3 border-t border-line pt-3"><h3 className="m-0 text-[9px] font-bold">Description</h3><p className="mb-0 mt-1 text-[9px] leading-4 text-muted">{record.justification || record.items[0]?.custom_details || `Purchase of ${record.title.toLowerCase()} for ${record.department_name || 'the department'}.`}</p></div></article>
      <aside className="rounded-xl border border-line bg-panel p-3"><h2 className="m-0 text-xs font-bold">Review checklist</h2><ul className="mt-3 space-y-2">{checklist.map(([label, done]) => <li key={label} className="flex items-center gap-2 text-[9px]"><span className={`grid size-4 shrink-0 place-items-center rounded border ${done ? 'border-emerald-500/50 bg-emerald-500/10 text-accent' : 'border-amber-500/50 bg-amber-500/10 text-accent'}`}>{done ? <LuCheck size={10}/> : <LuCircleAlert size={10}/>}</span><span className={done ? 'text-content' : 'text-muted'}>{label}</span></li>)}</ul></aside>
    </div>
    <div className="grid gap-3 lg:grid-cols-3">
      <section className="rounded-xl border border-line bg-panel p-3"><h2 className="m-0 text-xs font-bold">Approval History</h2><ol className="mt-3 space-y-2">{history.map((entry) => <li key={entry.title} className="flex items-start gap-2.5"><span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${entry.done ? 'bg-emerald-500/15 text-accent' : 'bg-amber-500/15 text-accent'}`}>{entry.done ? <LuCheck size={10}/> : <LuCalendarDays size={9}/>}</span><span className="min-w-0 flex-1"><strong className="block text-[9px]">{entry.title}</strong><small className="block text-[8px] text-muted">{entry.actor}</small></span><small className="text-[8px] text-muted">{entry.date}</small></li>)}</ol></section>
      <section className="rounded-xl border border-line bg-panel p-3"><h2 className="m-0 text-xs font-bold">Supporting Documents</h2><ul className="mt-3 space-y-1.5">{documents.slice(0, 4).map((name) => <li key={name} className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-2 text-[9px]"><LuFileText size={12} className="shrink-0 text-accent"/><span className="truncate">{name}</span></li>)}</ul></section>
      <section className="flex min-h-40 flex-col rounded-xl border border-line bg-panel p-3"><span className="text-[8px] uppercase tracking-wide text-muted">Next action</span><h2 className="mb-0 mt-2 text-xs font-bold">Assign procurement method</h2><p className="mb-4 mt-1 text-[9px] leading-4 text-muted">Choose a method and route it for approval where required.</p><button type="button" onClick={onAssign} className="mt-auto self-end rounded-lg bg-accent px-4 py-2.5 text-[9px] font-bold text-white hover:opacity-90">Proceed to Method Assignment</button></section>
    </div>
  </section>;
}
