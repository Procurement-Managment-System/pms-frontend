import { useEffect, useMemo, useState } from 'react';
import { LuCheck, LuSend, LuX } from 'react-icons/lu';
import type { ProcurementRuleRecord } from '../../api/configuration/procurementRules.ts';
import { suppliersApi, type ProcurementSupplier } from '../../api/suppliers.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { solicitationsApi, type SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { requestCode } from '../../utils/recordCodes.ts';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const minimumSupplierCount = 3;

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

function localDateTimeMin() {
  const date = new Date(Date.now() + 60_000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function instructionSection(instructions: string, heading: string) {
  const prefix = `${heading}:`;
  const section = instructions.split('\n\n').find((part) => part.startsWith(prefix));
  return section?.slice(prefix.length).trim() ?? '';
}

function localDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function instructionsFor(record: RequisitionRecord, title: string, scope: string, specifications: string, deliveryLocation: string, deliveryDays: string, validityDays: string, paymentTerms: string) {
  const items = record.items.map((item, index) => {
    const name = item.item_name || item.catalogue_item_name || item.custom_name || `Item ${index + 1}`;
    const details = item.custom_details?.trim() || item.notes?.trim();
    return `- ${name} · quantity ${item.quantity} ${item.unit || 'units'}${details ? ` · ${details}` : ''}`;
  });
  return [
    `RFQ title: ${title.trim()}`,
    `Requisition: ${requestCode(record.id)} · ${record.title}`,
    `Department: ${record.department_name || 'Not recorded'}`,
    `Scope: ${scope.trim()}`,
    items.length ? `Requested items:\n${items.join('\n')}` : '',
    specifications.trim() ? `Technical specifications:\n${specifications.trim()}` : '',
    deliveryLocation.trim() ? `Delivery location: ${deliveryLocation.trim()}` : '',
    deliveryDays ? `Required delivery within: ${deliveryDays} days` : '',
    validityDays ? `Quotation validity: ${validityDays} days` : '',
    paymentTerms.trim() ? `Payment terms: ${paymentTerms.trim()}` : '',
  ].filter(Boolean).join('\n\n');
}

export function ProcurementMethodAssignment({
  record,
  rules,
  existingSolicitation,
  onClose,
  onComplete,
}: {
  record: RequisitionRecord;
  rules: ProcurementRuleRecord[];
  existingSolicitation?: SolicitationRecord;
  onClose: () => void;
  onComplete: (solicitation: SolicitationRecord) => void;
}) {
  const total = amount(record);
  const applicableRules = useMemo(() => rules.filter((rule) => applies(total, rule)), [rules, total]);
  const [selected, setSelected] = useState<number | null>(null);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [supplierLoading, setSupplierLoading] = useState(true);
  const [supplierError, setSupplierError] = useState('');
  const [selectedSuppliers, setSelectedSuppliers] = useState<number[]>([]);
  const [title, setTitle] = useState(() => existingSolicitation ? instructionSection(existingSolicitation.instructions, 'RFQ title') : record.title ? `RFQ – ${record.title}` : '');
  const [scope, setScope] = useState(() => existingSolicitation ? instructionSection(existingSolicitation.instructions, 'Scope') : record.justification || '');
  const [specifications, setSpecifications] = useState(() => existingSolicitation ? instructionSection(existingSolicitation.instructions, 'Technical specifications') : record.technical_specifications || '');
  const [deliveryLocation, setDeliveryLocation] = useState(() => existingSolicitation ? instructionSection(existingSolicitation.instructions, 'Delivery location') : record.campus || '');
  const [deliveryDays, setDeliveryDays] = useState(() => instructionSection(existingSolicitation?.instructions ?? '', 'Required delivery within').replace(/ days$/, '') || '14');
  const [validityDays, setValidityDays] = useState(() => instructionSection(existingSolicitation?.instructions ?? '', 'Quotation validity').replace(/ days$/, '') || '30');
  const [paymentTerms, setPaymentTerms] = useState(() => instructionSection(existingSolicitation?.instructions ?? '', 'Payment terms') || '30 days after delivery and invoice');
  const [closingAt, setClosingAt] = useState(() => localDateTime(existingSolicitation?.closing_at));
  const [draftId, setDraftId] = useState<number | null>(() => existingSolicitation?.status === 'DRAFT' ? existingSolicitation.id : null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [error, setError] = useState('');
  const [published, setPublished] = useState<SolicitationRecord | null>(() => existingSolicitation?.status === 'PUBLISHED' ? existingSolicitation : null);
  const [notice, setNotice] = useState(() => existingSolicitation?.status === 'DRAFT' ? 'An RFQ draft is already saved for this requisition. Select suppliers and continue to publish it.' : '');

  useEffect(() => {
    setSelected(applicableRules.find((rule) => rule.procurement_method === 'rfq')?.id ?? applicableRules[0]?.id ?? null);
  }, [applicableRules]);
  useEffect(() => {
    const controller = new AbortController();
    setSupplierLoading(true);
    suppliersApi.listActive(controller.signal)
      .then((rows) => setSuppliers(rows.filter((supplier) => supplier.status === 'ACTIVE')))
      .catch((reason: unknown) => { if (!controller.signal.aborted) setSupplierError(reason instanceof Error ? reason.message : 'Active suppliers could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setSupplierLoading(false); });
    return () => controller.abort();
  }, []);

  const selectedRule = applicableRules.find((rule) => rule.id === selected) ?? null;
  const isRfqMethod = selectedRule?.procurement_method === 'rfq';
  const requiredSupplierCount = Math.max(minimumSupplierCount, selectedRule?.minimum_quotes ?? 0);
  const filteredSuppliers = suppliers.filter((supplier) => `${supplier.name} ${supplier.email}`.toLowerCase().includes(supplierSearch.toLowerCase()));
  const fieldClass = 'mt-1.5 w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-xs text-content outline-none focus:border-accent disabled:opacity-60';

  async function saveDraft(): Promise<number | null> {
    if (!selectedRule || !isRfqMethod) return null;
    const payload = {
      requisition: record.id,
      kind: 'RFQ' as const,
      instructions: instructionsFor(record, title, scope, specifications, deliveryLocation, deliveryDays, validityDays, paymentTerms),
      closing_at: new Date(closingAt).toISOString(),
    };
    const saved = draftId
      ? await solicitationsApi.update(draftId, payload)
      : await solicitationsApi.create(payload);
    setDraftId(saved.id);
    return saved.id;
  }

  function validate() {
    if (!record.status || record.status !== 'APPROVED') return 'This requisition must be fully approved before sourcing can begin.';
    if (existingSolicitation?.kind === 'RFP') return 'An RFP is already linked to this requisition. Continue it from the RFP workspace.';
    if (!selectedRule) return 'Select an active method rule that applies to the requisition value.';
    if (!isRfqMethod) return 'The selected method is not an RFQ. The current linked form supports RFQ publication only.';
    if (selectedRule.requires_board_approval) return 'This rule requires board approval. The current RFQ API cannot verify or record that approval, so publication is blocked.';
    if (!title.trim()) return 'Enter an RFQ title.';
    if (!scope.trim()) return 'Describe what suppliers should quote.';
    if (!closingAt || Number.isNaN(new Date(closingAt).getTime()) || new Date(closingAt) <= new Date()) return 'Choose a future closing date and time.';
    if (!selectedSuppliers.length) return 'Select active suppliers to invite.';
    return '';
  }

  async function handlePublish() {
    setError('');
    setNotice('');
    const validation = validate();
    if (validation) { setError(validation); return; }
    if (supplierLoading || supplierError) { setError('Active supplier records must load before invitations can be sent.'); return; }
    if (selectedSuppliers.length < requiredSupplierCount) {
      setError(`Select at least ${requiredSupplierCount} suppliers for this method and RFQ rule.`);
      return;
    }
    setBusy(true);
    let draftWasSaved = draftId != null;
    try {
      const id = await saveDraft();
      if (id == null) return;
      draftWasSaved = true;
      const result = await solicitationsApi.publish(id, selectedSuppliers);
      setPublished(result);
      const failed = result.invitations?.filter((invitation) => invitation.delivery_status === 'FAILED').length ?? 0;
      setNotice(failed ? `RFQ published. ${failed} supplier invitation${failed === 1 ? '' : 's'} need attention.` : 'RFQ published and supplier invitations were queued.');
    } catch (reason) {
      setError(draftWasSaved ? `The RFQ draft is saved, but publishing failed: ${reason instanceof Error ? reason.message : 'Please try again.'}` : reason instanceof Error ? reason.message : 'The RFQ could not be published.');
    } finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-2 backdrop-blur-sm sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="procurement-sourcing-title" className="relative my-auto grid max-h-[calc(100vh-1rem)] w-full max-w-5xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-xl border border-line bg-panel text-content shadow-2xl sm:max-h-[calc(100vh-2.5rem)]">
      <header className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5"><div><p className="m-0 text-[9px] font-semibold uppercase tracking-wide text-muted">{requestCode(record.id)} · {record.department_name || 'Department not recorded'}</p><h2 id="procurement-sourcing-title" className="mb-0 mt-1 text-sm font-bold">Choose a method and prepare sourcing</h2></div><button type="button" aria-label="Close sourcing form" disabled={busy} onClick={() => published ? onComplete(published) : onClose()} className="rounded p-1 text-muted hover:bg-surface disabled:opacity-50"><LuX size={16}/></button></header>

      <div className="min-h-0 overflow-y-auto p-3 sm:p-5">
        <ol aria-label="Sourcing steps" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{['Sourcing details', 'Request information', 'Review', 'Select suppliers'].map((label, index) => <li key={label}><button type="button" disabled={busy || Boolean(published)} onClick={() => setStep(index + 1)} className={`flex w-full items-center gap-2 rounded-lg border px-2 py-2 text-left text-[10px] ${step === index + 1 ? 'border-accent bg-accent/10 text-content' : step > index + 1 ? 'border-emerald-300 text-emerald-800' : 'border-line text-muted'}`}><span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface font-bold">{step > index + 1 ? <LuCheck size={12}/> : index + 1}</span><span className="font-semibold">{label}</span></button></li>)}</ol>
        <section className="mb-4 rounded-lg border border-line bg-surface p-3"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Info label="Requisition" value={requestCode(record.id)}/><Info label="Description" value={record.title || 'Purchase requisition'}/><Info label="Estimated value" value={total == null ? 'Not available' : money.format(total)}/><Info label="Status" value={record.status_display || record.status}/></div></section>

        {step === 1 && <div className="space-y-4">
          <section><h3 className="mb-2 text-sm font-bold">Select sourcing route</h3><p className="mb-3 mt-0 text-xs text-muted">Choose an available method for this requisition’s estimated value.</p><div className="grid gap-3 md:grid-cols-2">{applicableRules.map((rule) => <label key={rule.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${selected === rule.id ? 'border-accent bg-accent/10' : 'border-line bg-panel hover:border-accent'}`}><input type="radio" name="procurement-method" value={rule.id} checked={selected === rule.id} disabled={busy || Boolean(published)} onChange={() => { setSelected(rule.id); setError(''); setNotice(''); }} className="mt-1 accent-accent"/><span><strong className="block text-sm">{rule.procurement_method_display}</strong><span className="mt-1 block text-xs text-muted">{rule.description || rule.name}</span><span className="mt-2 block text-[10px] text-muted">{rule.minimum_quotes} minimum quotations{rule.requires_rfq ? ' · RFQ required' : ''}{rule.requires_board_approval ? ' · Board approval required' : ''}</span></span></label>)}</div>{!applicableRules.length && <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{total == null ? 'A priced requisition total is required to match an active method rule.' : 'No active method rule covers this requisition value. Ask an administrator to update the procurement rules.'}</p>}{selectedRule && !isRfqMethod && <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">This method is available for the value band, but the current sourcing form can publish RFQs only.</p>}{selectedRule?.requires_board_approval && <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">This rule requires board approval, which the current RFQ endpoint cannot verify. Publication will be blocked.</p>}</section>
          <section className="rounded-lg border border-line bg-panel p-4"><div className="mb-2 flex items-center justify-between"><div><h3 className="m-0 text-sm font-bold">Items to source</h3><p className="mb-0 mt-1 text-xs text-muted">These items come from the requisition and will be included in the invitation.</p></div><span className="text-xs text-muted">{record.items.length} items</span></div>{record.items.length ? <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-muted"><tr><th className="p-2">#</th><th className="p-2">Item / description</th><th className="p-2">Quantity</th><th className="p-2">Unit</th><th className="p-2 text-right">Estimated cost</th></tr></thead><tbody>{record.items.map((item, index) => <tr key={item.id || index} className="border-t border-line"><td className="p-2">{index + 1}</td><td className="p-2"><strong>{item.item_name || item.catalogue_item_name || item.custom_name || `Item ${index + 1}`}</strong>{(item.custom_details || item.notes) && <span className="block text-muted">{item.custom_details || item.notes}</span>}</td><td className="p-2">{item.quantity}</td><td className="p-2">{item.unit || '—'}</td><td className="p-2 text-right">{item.unit_price != null && item.unit_price !== '' ? money.format(Number(item.unit_price) * item.quantity) : '—'}</td></tr>)}</tbody></table></div> : <p className="mb-0 text-xs text-amber-700">No requisition line items are available; add them before sourcing.</p>}<div className="mt-3 text-right text-sm font-bold">Estimated total: <span className="text-emerald-700">{total == null ? 'Not available' : money.format(total)}</span></div></section>
        </div>}

        {step === 2 && <section className="space-y-4"><div><h3 className="m-0 text-sm font-bold">Request information</h3><p className="mb-0 mt-1 text-xs text-muted">Set the requirements and deadline suppliers will use to prepare their quotation.</p></div><label className="block text-xs font-semibold">RFQ title<input disabled={busy || Boolean(published)} value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} maxLength={150}/></label><label className="block text-xs font-semibold">Scope / what suppliers should quote<textarea disabled={busy || Boolean(published)} value={scope} onChange={(event) => setScope(event.target.value)} className={`${fieldClass} min-h-24 resize-y`} placeholder="Describe the goods or services, quantities, and expected outcomes."/></label><label className="block text-xs font-semibold">Technical specifications<textarea disabled={busy || Boolean(published)} value={specifications} onChange={(event) => setSpecifications(event.target.value)} className={`${fieldClass} min-h-20 resize-y`} placeholder="Additional technical requirements (optional)"/></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold">Closing date and time<input disabled={busy || Boolean(published)} type="datetime-local" min={localDateTimeMin()} value={closingAt} onChange={(event) => setClosingAt(event.target.value)} className={fieldClass}/></label><label className="block text-xs font-semibold">Delivery location<input disabled={busy || Boolean(published)} value={deliveryLocation} onChange={(event) => setDeliveryLocation(event.target.value)} className={fieldClass} placeholder="e.g. Main campus stores"/></label></div><div className="grid gap-3 sm:grid-cols-3"><label className="block text-xs font-semibold">Delivery within (days)<input disabled={busy || Boolean(published)} type="number" min="1" value={deliveryDays} onChange={(event) => setDeliveryDays(event.target.value)} className={fieldClass}/></label><label className="block text-xs font-semibold">Quotation validity (days)<input disabled={busy || Boolean(published)} type="number" min="1" value={validityDays} onChange={(event) => setValidityDays(event.target.value)} className={fieldClass}/></label><label className="block text-xs font-semibold">Payment terms<input disabled={busy || Boolean(published)} value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} className={fieldClass}/></label></div><p className="m-0 text-[10px] text-muted">The current API stores these values together in the RFQ instruction field.</p></section>}

        {step === 3 && <section className="space-y-4"><div><h3 className="m-0 text-sm font-bold">Review sourcing request</h3><p className="mb-0 mt-1 text-xs text-muted">Confirm the request details before selecting recipients.</p></div><div className="grid gap-3 sm:grid-cols-3"><Info label="Method" value={selectedRule?.procurement_method_display || 'Not selected'}/><Info label="Requisition value" value={total == null ? 'Not available' : money.format(total)}/><Info label="Items" value={String(record.items.length)}/></div><div className="rounded-lg border border-line p-4"><h4 className="mb-2 mt-0 text-sm font-bold">{title || 'Untitled RFQ'}</h4><p className="whitespace-pre-wrap text-xs text-muted">{scope || 'No scope provided.'}</p><dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3"><Review label="Closing" value={closingAt ? new Date(closingAt).toLocaleString() : 'Not set'}/><Review label="Delivery location" value={deliveryLocation || 'Not set'}/><Review label="Delivery timeframe" value={`${deliveryDays || '—'} days`}/><Review label="Quotation validity" value={`${validityDays || '—'} days`}/><Review label="Payment terms" value={paymentTerms || 'Not set'}/></dl>{specifications && <div className="mt-3 border-t border-line pt-3 text-xs"><strong>Technical specifications</strong><p className="mb-0 whitespace-pre-wrap text-muted">{specifications}</p></div>}</div><div className="rounded-lg border border-line p-4"><h4 className="mb-2 mt-0 text-sm font-bold">Requisition items</h4>{record.items.map((item, index) => <p key={item.id || index} className="my-1 text-xs">{item.item_name || item.catalogue_item_name || item.custom_name || `Item ${index + 1}`} <span className="text-muted">· Qty {item.quantity} {item.unit || ''}</span></p>)}</div></section>}

        {step === 4 && <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.8fr)]"><section className="rounded-lg border border-line p-4"><h3 className="mb-1 mt-0 text-sm font-bold">Select suppliers</h3><p className="mb-3 mt-0 text-xs text-muted">Choose at least {requiredSupplierCount} active suppliers to invite.</p><input aria-label="Search suppliers" value={supplierSearch} onChange={(event) => setSupplierSearch(event.target.value)} placeholder="Search suppliers…" className={fieldClass}/>{supplierLoading ? <p role="status" className="text-xs text-muted">Loading active suppliers…</p> : supplierError ? <div role="alert" className="mt-3 text-xs text-rose-700">{supplierError}<button type="button" onClick={() => { setSupplierError(''); setSupplierLoading(true); suppliersApi.listActive().then((rows) => setSuppliers(rows.filter((supplier) => supplier.status === 'ACTIVE'))).catch((reason: unknown) => setSupplierError(reason instanceof Error ? reason.message : 'Active suppliers could not be loaded.')).finally(() => setSupplierLoading(false)); }} className="ml-2 underline">Retry</button></div> : <div className="mt-3 divide-y divide-line">{filteredSuppliers.map((supplier) => <label key={supplier.id} className="flex cursor-pointer items-center gap-3 py-3"><input type="checkbox" disabled={busy || Boolean(published)} checked={selectedSuppliers.includes(supplier.id)} onChange={(event) => setSelectedSuppliers((current) => event.target.checked ? [...new Set([...current, supplier.id])] : current.filter((id) => id !== supplier.id))} className="size-4 accent-accent"/><span className="min-w-0 flex-1"><strong className="block text-xs">{supplier.name}</strong><span className="block truncate text-[10px] text-muted">{supplier.email}</span></span><span className="text-[10px] text-muted">Active</span></label>)}{!filteredSuppliers.length && <p className="py-3 text-xs text-muted">No matching active suppliers.</p>}</div>}</section><aside className="h-fit rounded-lg border border-line bg-surface p-4"><h3 className="mb-1 mt-0 text-sm font-bold">Selected suppliers ({selectedSuppliers.length})</h3><p className="mb-3 mt-0 text-xs text-muted">The RFQ will be sent to these suppliers.</p>{suppliers.filter((supplier) => selectedSuppliers.includes(supplier.id)).map((supplier) => <div key={supplier.id} className="border-b border-line py-2"><strong className="block text-xs">{supplier.name}</strong><span className="text-[10px] text-muted">{supplier.email}</span></div>)}{selectedSuppliers.length >= requiredSupplierCount && <p className="mt-3 rounded-lg bg-emerald-100 p-3 text-xs text-emerald-900">RFQ ready to send to the selected suppliers.</p>}</aside></div>}

        {error && <p role="alert" className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>}{notice && <p role="status" className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{notice}{published?.invitations?.length ? <span className="ml-1">({published.invitations.filter((invitation) => invitation.delivery_status === 'SENT').length} sent, {published.invitations.filter((invitation) => invitation.delivery_status === 'FAILED').length} failed)</span> : null}</p>}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-panel px-3 py-3 sm:px-5"><button type="button" disabled={busy || Boolean(published) || step === 1} onClick={() => { setError(''); setStep((current) => Math.max(1, current - 1)); }} className="rounded-lg border border-line px-4 py-2.5 text-xs font-semibold disabled:opacity-40">Back</button><div className="ml-auto flex flex-wrap gap-2">{!published && <button type="button" disabled={busy || !isRfqMethod || !selectedRule} onClick={async () => { setError(''); setBusy(true); try { await saveDraft(); setNotice('RFQ draft saved. You can return to it and continue later.'); } catch (reason) { setError(reason instanceof Error ? reason.message : 'The draft could not be saved.'); } finally { setBusy(false); } }} className="rounded-lg border border-line px-4 py-2.5 text-xs font-semibold disabled:opacity-50">{busy ? 'Saving…' : 'Save as draft'}</button>}{published ? <button type="button" onClick={() => onComplete(published)} className="rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white">Done</button> : step < 4 ? <button type="button" disabled={busy} onClick={() => { setError(''); if (step === 1 && (!selectedRule || !isRfqMethod)) { setError(selectedRule ? 'This form can currently publish RFQs only. Select an RFQ method to continue.' : 'Select an active RFQ method to continue.'); return; } if (step === 1 && selectedRule?.requires_board_approval) { setError('This method requires board approval before this RFQ can be published.'); return; } if (step === 2 && (!title.trim() || !scope.trim() || !closingAt || new Date(closingAt) <= new Date())) { setError('Complete the RFQ title, scope, and a future closing date before continuing.'); return; } if (step === 3 && !record.items.length) { setError('Add at least one requisition item before inviting suppliers.'); return; } setStep((current) => current + 1); }} className="rounded-lg bg-emerald-800 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">Next: {['', 'Request information', 'Review', 'Select suppliers'][step]}</button> : <button type="button" disabled={busy || supplierLoading || Boolean(supplierError) || selectedSuppliers.length < requiredSupplierCount} onClick={() => void handlePublish()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"><LuSend size={14}/>{busy ? 'Sending…' : 'Send RFQ to suppliers'}</button>}</div></footer>
    </section>
  </div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><span className="block text-[8px] font-bold uppercase tracking-wide text-muted">{label}</span><strong className="mt-1 block truncate text-[10px] font-semibold text-content" title={value}>{value}</strong></div>;
}

function Review({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-[10px] font-semibold text-muted">{label}</dt><dd className="mb-0 mt-1 text-xs font-medium">{value}</dd></div>;
}
