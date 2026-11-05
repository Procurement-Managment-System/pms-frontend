import { useEffect, useMemo, useState } from 'react';
import { LuCircleHelp, LuClock3, LuFileText, LuX } from 'react-icons/lu';
import type { ProcurementRuleRecord } from '../../api/configuration/procurementRules.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { requestCode } from '../../utils/recordCodes.ts';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });

function amount(record: RequisitionRecord): number | null {
  if (record.estimated_total != null && Number.isFinite(Number(record.estimated_total))) return Number(record.estimated_total);
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const values = record.items.map((item) => Number(item.unit_price) * item.quantity);
  return values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) : null;
}

function applies(value: number | null, rule: ProcurementRuleRecord) {
  if (value == null) return false;
  const minimum = Number(rule.min_amount);
  const maximum = rule.max_amount == null ? null : Number(rule.max_amount);
  return Number.isFinite(minimum) && value >= minimum && (maximum == null || Number.isFinite(maximum) && value <= maximum);
}

export function ProcurementMethodAssignment({ record, rules, onClose, onUnavailable }: { record: RequisitionRecord; rules: ProcurementRuleRecord[]; onClose: () => void; onUnavailable: () => void }) {
  const total = amount(record);
  const applicableRules = useMemo(() => rules.filter((rule) => applies(total, rule)), [rules, total]);
  const [selected, setSelected] = useState<number | null>(null);
  const [justification, setJustification] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setSelected(applicableRules[0]?.id ?? null);
  }, [applicableRules]);
  const selectedRule = applicableRules.find((rule) => rule.id === selected) ?? null;

  function unavailable() {
    setNotice('The backend does not provide a procurement-method assignment or submission endpoint. No change was saved.');
    onUnavailable();
  }

  return <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-2 backdrop-blur-sm sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="procurement-assignment-title" className="relative my-auto grid max-h-[calc(100vh-1rem)] w-full max-w-5xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-xl border border-line bg-panel text-content shadow-2xl sm:max-h-[calc(100vh-2.5rem)]">
      <header className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5"><h2 id="procurement-assignment-title" className="m-0 text-sm font-bold">Assign Procurement Method &amp; Route</h2><button type="button" aria-label="Close assignment" onClick={onClose} className="rounded p-1 text-muted hover:bg-surface hover:text-white"><LuX size={16}/></button></header>
      <div className="grid min-h-0 gap-4 overflow-y-auto p-3 sm:p-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-3">
          <section className="grid grid-cols-2 gap-2 rounded-lg bg-surface p-3 sm:grid-cols-4"><Info label="Requisition" value={requestCode(record.id)}/><Info label="Description" value={record.title || 'Purchase requisition'}/><Info label="Value" value={total == null ? 'Not available' : money.format(total)}/><Info label="Department" value={record.department_name || '—'}/></section>
          <section><h3 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-muted">Select procurement method <span className="text-rose-400">*</span></h3><div className="space-y-1.5">{applicableRules.map((rule) => <label key={rule.id} className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-2.5 py-2 transition-colors ${selected === rule.id ? 'border-accent bg-accent/10' : 'border-line bg-panel hover:border-accent'}`}><input type="radio" name="procurement-method" value={rule.id} checked={selected === rule.id} onChange={() => setSelected(rule.id)} className="accent-accent"/><span className="min-w-0"><strong className="block text-[11px] font-semibold">{rule.procurement_method_display}</strong><small className="block text-[9px] text-muted">{rule.name} · {rule.description || rule.code}</small></span></label>)}{!applicableRules.length && <p className="m-0 rounded-md border border-line bg-panel px-2.5 py-3 text-[9px] text-muted">{total == null ? 'A priced requisition total is required to match an active procurement rule.' : rules.length ? 'No active procurement rule covers this requisition value.' : 'No active procurement rules were returned by the backend.'}</p>}</div></section>
          <section className="rounded-md bg-surface p-3"><h3 className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Method requirements</h3><p className="m-0 text-[10px] leading-4 text-muted">{selectedRule ? `${selectedRule.minimum_quotes} minimum quotation${selectedRule.minimum_quotes === 1 ? '' : 's'}${selectedRule.requires_rfq ? ' · RFQ required' : ''}${selectedRule.requires_board_approval ? ' · Board approval required' : ''}.` : 'Requirements are unavailable until an active rule applies.'}</p></section>
          <label className="block text-[10px] font-bold uppercase tracking-wide text-muted">Justification<textarea rows={2} value={justification} onChange={(event) => setJustification(event.target.value)} className="mt-1.5 w-full resize-y rounded-md border border-line bg-panel px-2.5 py-2 text-[11px] font-normal normal-case tracking-normal text-content outline-none focus:border-blue-500" placeholder="Enter a justification if required by the procurement process."/></label>
          <div className="grid gap-2 sm:grid-cols-2"><div className="block rounded-md border border-line bg-panel px-2.5 py-2 text-[9px] text-muted"><span className="block font-bold uppercase tracking-wide">Supporting documentation</span><span className="mt-1 block">Attachments are not available to Procurement Officers through the current API.</span></div><div className="block rounded-md border border-line bg-panel px-2.5 py-2 text-[9px] text-muted"><span className="block font-bold uppercase tracking-wide">Approval routing</span><span className="mt-1 block">The method assignment route is not exposed by the backend.</span></div></div>
          {notice && <p role="status" className="m-0 rounded-md border border-amber-800 bg-amber-950/40 px-3 py-2 text-[9px] text-amber-200">{notice}</p>}
        </div>
        <aside className="flex flex-col rounded-lg border border-line bg-panel p-3"><h3 className="mb-3 text-[11px] font-bold">Routing preview</h3><div className="rounded-md border border-line bg-surface p-2.5"><p className="m-0 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-accent"><LuClock3 size={10}/>Unavailable</p><p className="mb-0 mt-1 text-[9px] leading-4 text-muted">No procurement assignment or routing API is registered. This selection is not saved.</p></div><div className="mt-3 flex items-center gap-2 text-[9px] text-muted"><LuCircleHelp size={12}/>The method selection cannot be persisted.</div><button type="button" onClick={unavailable} disabled={!selectedRule} className="mt-4 w-full rounded-md bg-accent px-3 py-2.5 text-[10px] font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">Assign &amp; Route</button></aside>
      </div>
      <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-panel px-3 py-2.5 sm:px-4"><button type="button" onClick={onClose} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold text-muted hover:bg-surface">Cancel</button><button type="button" onClick={unavailable} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold text-content hover:bg-surface"><LuFileText size={12} className="mr-1 inline"/>Save as Draft</button></footer>
    </section>
  </div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><span className="block text-[7px] font-bold uppercase tracking-wide text-muted">{label}</span><strong className="mt-1 block truncate text-[9px] font-semibold text-content" title={value}>{value}</strong></div>;
}
