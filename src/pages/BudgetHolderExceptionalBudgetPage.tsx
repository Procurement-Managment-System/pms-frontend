import { useState, type ReactNode } from 'react';
import { LuArrowRight, LuCalendarClock, LuCheck, LuCircleDollarSign, LuFileText, LuPaperclip, LuShieldCheck, LuTriangleAlert } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const previewCodes = [
  { code: 'IT-OPS-2026', name: 'IT Operations', allocated: 575_000, committed: 312_420, available: 262_580 },
  { code: 'FAC-MNT-2026', name: 'Facilities Maintenance', allocated: 582_500, committed: 171_250, available: 411_250 },
  { code: 'ADM-SUP-2026', name: 'Administrative Supplies', allocated: 583_000, committed: 468_650, available: 114_350 },
  { code: 'TR-OPS-2026', name: 'Transport Operations', allocated: 530_000, committed: 335_340, available: 194_660 },
];
const resolutionOptions = [
  { id: 'reallocate', title: 'Reallocate budget', description: 'Move available funds from another department budget code.' },
  { id: 'adjust', title: 'Adjust request', description: 'Review the request scope or amount to fit the current balance.' },
  { id: 'supplement', title: 'Request supplementary funds', description: 'Escalate the shortfall for additional budget approval.' },
] as const;

export function BudgetHolderExceptionalBudgetPage() {
  const [budgetCode, setBudgetCode] = useState(previewCodes[0]!.code);
  const [resolution, setResolution] = useState<(typeof resolutionOptions)[number]['id']>('supplement');
  const [reason, setReason] = useState('Urgent replacement of obsolete computers for the Computer Lab.');
  const [attachment, setAttachment] = useState('');
  const [notice, setNotice] = useState('');
  const [escalate, setEscalate] = useState(true);
  const code = previewCodes.find((item) => item.code === budgetCode) ?? previewCodes[0]!;
  const requested = 375_000;
  const shortfall = Math.max(0, requested - code.available);

  function save(action: 'Draft saved' | 'Exception submitted for review') {
    setNotice(`${action}. This is a frontend preview; no information was sent to the server.`);
  }

  return <DashboardPageLayout eyebrow="Budget Holder / Budget / Exceptional Budget" title="Budget Exception Handling" description="Review a budget shortfall and choose how to resolve it before the request proceeds." className="budget-holder-exception-page">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard label="Requested Amount" value={money.format(requested)} note="REQ-2026-0142" icon={<LuCircleDollarSign size={17}/>} />
      <SummaryCard label="Available Balance" value={money.format(code.available)} note={code.code} icon={<LuShieldCheck size={17}/>} />
      <SummaryCard label="Budget Shortfall" value={money.format(shortfall)} note="Amount requiring resolution" icon={<LuTriangleAlert size={17}/>} warning />
      <SummaryCard label="Exception Status" value="Needs review" note="Budget holder action required" icon={<LuCalendarClock size={17}/>} />
    </div>

    {notice && <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}<button type="button" className="ml-3 font-semibold underline" onClick={() => setNotice('')}>Dismiss</button></div>}

    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,.8fr)]">
      <div className="grid gap-3">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-budget-details">
          <div className="mb-4 flex items-start justify-between gap-3"><div><h2 id="exception-budget-details" className="m-0 text-sm font-bold">Exception Budget Details</h2><p className="mb-0 mt-1 text-[10px] text-muted">Budget balances use local preview values.</p></div><span className="rounded-full bg-amber-100 px-2.5 py-1 text-[9px] font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">EXCEPTION · {money.format(shortfall)} over balance</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Detail label="Request reference" value="REQ-2026-0142" />
            <Detail label="Request title" value="ICT equipment for Computer Lab" />
            <Detail label="Department" value="Administration" />
            <Detail label="Requested by" value="Namtebi Sarah" />
            <label className="grid gap-1.5 text-[10px] text-muted sm:col-span-2"><span>Budget code</span><select className="rounded-md border border-line bg-surface px-3 py-2.5 text-xs text-content" value={budgetCode} onChange={(event) => setBudgetCode(event.target.value)}>{previewCodes.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Allocated', money.format(code.allocated)], ['Committed', money.format(code.committed)], ['Available', money.format(code.available)], ['After request', money.format(code.available - requested)]].map(([label, value]) => <div key={label} className="rounded-lg bg-surface p-3"><span className="block text-[9px] text-muted">{label}</span><strong className="mt-1 block text-[10px]">{value}</strong></div>)}</div>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="resolution-options">
          <div className="mb-3"><h2 id="resolution-options" className="m-0 text-sm font-bold">Resolution Options</h2><p className="mb-0 mt-1 text-[10px] text-muted">Choose the proposed action for this exception.</p></div>
          <div className="grid gap-2">{resolutionOptions.map((option) => <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${resolution === option.id ? 'border-accent bg-accent/5' : 'border-line bg-panel hover:bg-surface'}`}><input type="radio" name="exception-resolution" value={option.id} checked={resolution === option.id} onChange={() => setResolution(option.id)} className="mt-1 accent-[var(--accent)]"/><span><strong className="block text-xs">{option.title}</strong><small className="mt-1 block text-[10px] text-muted">{option.description}</small></span></label>)}</div>
          <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-muted"><span>Reason for exception</span><textarea className="min-h-20 resize-y rounded-md border border-line bg-surface p-3 text-xs font-normal text-content" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Explain why the request exceeds the available budget."/><small className="text-right font-normal">{reason.length} / 1000</small></label>
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-dashed border-line bg-surface p-3"><LuPaperclip size={14} className="text-muted"/><label className="grid flex-1 gap-1 text-[10px] font-semibold text-content" htmlFor="exception-supporting-file"><span>Supporting document</span><input id="exception-supporting-file" className="block w-full text-[10px] font-normal text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-line file:bg-panel file:px-3 file:py-1.5 file:text-[10px] file:font-semibold file:text-content" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(event) => setAttachment(event.target.files?.[0]?.name ?? '')}/></label>{attachment && <span className="text-[9px] text-emerald-700 dark:text-emerald-300">Selected: {attachment}</span>}</div>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-escalation">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="exception-escalation" className="m-0 text-sm font-bold">CFO Escalation</h2><p className="mb-0 mt-1 text-[10px] text-muted">Escalate the exception when the selected resolution requires additional authority.</p></div><label className="inline-flex items-center gap-2 text-[10px] font-semibold"><input type="checkbox" checked={escalate} onChange={(event) => setEscalate(event.target.checked)} className="accent-[var(--accent)]"/>Escalate to Finance</label></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2"><Detail label="Escalation route" value={escalate ? 'Finance review → CFO approval' : 'No escalation selected'} /><Detail label="Required approval" value={escalate ? 'Supplementary budget authority' : 'Budget holder resolution'} /></div>
          <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-muted"><span>Escalation note</span><textarea className="min-h-16 resize-y rounded-md border border-line bg-surface p-3 text-xs font-normal text-content" defaultValue={`Please review the ${money.format(shortfall)} shortfall for ${code.code}.`} /></label>
          <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-[10px] font-semibold" onClick={() => save('Draft saved')}><LuFileText size={13}/>Save draft</button><button type="button" className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-[10px] font-semibold text-white disabled:opacity-50" disabled={!reason.trim()} onClick={() => save('Exception submitted for review')}>Submit exception <LuArrowRight size={13}/></button></div>
        </section>
      </div>

      <aside className="grid gap-3">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-timeline"><h2 id="exception-timeline" className="m-0 text-sm font-bold">Exception Timeline</h2><p className="mb-4 mt-1 text-[10px] text-muted">Track progress toward resolution.</p><ol className="grid gap-4 border-l border-line pl-4 text-[10px]"><TimelineItem title="Request submitted" detail="Namtebi Sarah · 26 Oct 2026, 10:24" done/><TimelineItem title="Budget exception identified" detail={`${money.format(shortfall)} exceeds the balance in ${code.code}.`} current/><TimelineItem title="Resolution review" detail="Waiting for budget holder decision."/><TimelineItem title="Finance / CFO approval" detail={escalate ? 'Will be routed after submission.' : 'Not requested.'}/></ol></section>
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-sm font-bold">Supporting Information</h2><dl className="mt-3 grid gap-3 text-[10px]"><Detail label="Owner" value="Budget Holder"/><Detail label="Financial year" value="FY 2026"/><Detail label="Current status" value="Needs resolution"/><Detail label="Next action" value={resolutionOptions.find((item) => item.id === resolution)?.title ?? 'Choose a resolution'}/></dl></section>
      </aside>
    </div>
  </DashboardPageLayout>;
}

function SummaryCard({ label, value, note, icon, warning = false }: { label: string; value: string; note: string; icon: ReactNode; warning?: boolean }) {
  return <article className="rounded-xl border border-line bg-panel p-3"><div className="flex items-start justify-between gap-2"><div><p className="m-0 text-[10px] text-muted">{label}</p><strong className={`mt-1 block text-sm font-bold ${warning ? 'text-amber-700 dark:text-amber-300' : 'text-content'}`}>{value}</strong><small className="mt-1 block text-[9px] text-muted">{note}</small></div><span className={`rounded-md p-2 ${warning ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200' : 'bg-surface text-accent'}`}>{icon}</span></div></article>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</dt><dd className="mb-0 mt-1 text-[10px] font-medium text-content">{value}</dd></div>;
}

function TimelineItem({ title, detail, done = false, current = false }: { title: string; detail: string; done?: boolean; current?: boolean }) {
  return <li className="relative"><span className={`absolute -left-[21px] top-0.5 grid size-3 place-items-center rounded-full ring-4 ring-panel ${done ? 'bg-emerald-600 text-white' : current ? 'bg-amber-500' : 'border border-muted bg-panel'}`}>{done && <LuCheck size={8}/>}</span><strong className={current ? 'text-amber-700 dark:text-amber-300' : 'text-content'}>{title}</strong><p className="mb-0 mt-1 text-[9px] text-muted">{detail}</p></li>;
}
