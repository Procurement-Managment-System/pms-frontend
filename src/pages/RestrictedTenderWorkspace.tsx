import { Fragment, useState } from 'react';
import type { ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import type { ProcurementSupplier } from '../api/suppliers.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';

type Props = {
  records: RequisitionRecord[];
  suppliers: ProcurementSupplier[];
  suppliersLoading: boolean;
  suppliersError: string;
  rules: ProcurementRuleRecord[];
  rulesLoading: boolean;
  rulesError: string;
  onBack: () => void;
  onViewDrafts: () => void;
  onSwitchToOpen: () => void;
};

const inputClass = 'w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-xs text-content placeholder:text-muted focus:border-[#704cf3] focus:outline-none focus:ring-2 focus:ring-[#704cf3]/15';
const fileTypes = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

function workingDate(days: number, start = new Date()) {
  const date = new Date(start);
  const direction = days < 0 ? -1 : 1;
  let remaining = Math.abs(days);
  while (remaining) {
    date.setDate(date.getDate() + direction);
    if (date.getDay() !== 0 && date.getDay() !== 6) remaining -= 1;
  }
  date.setHours(17, 0, 0, 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatTenderDate(value: string) {
  if (!value) return 'Set from the closing time';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Set from the closing time' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kampala' }).format(date);
}

function tenderAmount(record: RequisitionRecord) {
  if (record.estimated_total != null) return Number(record.estimated_total);
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  return record.items.reduce((total, item) => total + Number(item.unit_price) * item.quantity, 0);
}

function TenderWorkspace({ records, suppliers, suppliersLoading, suppliersError, rules, rulesLoading, rulesError, onBack, onViewDrafts, onSwitchToOpen, mode }: Props & { mode: 'open' | 'restricted' }) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [title, setTitle] = useState('');
  const [closingAt, setClosingAt] = useState('');
  const [bidValidity, setBidValidity] = useState('90');
  const [completionDays, setCompletionDays] = useState('60');
  const [openingAt, setOpeningAt] = useState('');
  const [clarificationAt, setClarificationAt] = useState('');
  const [securityRequired, setSecurityRequired] = useState(true);
  const [securityPercent, setSecurityPercent] = useState('2');
  const [securityValidity, setSecurityValidity] = useState('120');
  const [bidRule, setBidRule] = useState<'sealed' | 'all-lots'>('sealed');
  const [supplierAssignments, setSupplierAssignments] = useState<Record<number, number[]>>({});
  const [attachmentChoices, setAttachmentChoices] = useState<Record<string, boolean>>({});
  const [extraFiles, setExtraFiles] = useState<File[]>([]);
  const [editingItems, setEditingItems] = useState(false);
  const [itemEdits, setItemEdits] = useState<Record<string, { name: string; quantity: string; unit: string }>>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [status, setStatus] = useState('');

  const ruleFor = (record: RequisitionRecord) => {
    const value = tenderAmount(record);
    if (value == null) return undefined;
    return rules.filter((rule) => rule.is_active && rule.procurement_method === (mode === 'open' ? 'open_tender' : 'restricted_tender'))
      .filter((rule) => value >= Number(rule.min_amount) && (rule.max_amount == null || value <= Number(rule.max_amount)))
      .sort((a, b) => Number(b.min_amount) - Number(a.min_amount))[0];
  };
  const eligibleRecords = records.filter((record) => record.status === 'APPROVED'
    && (record.sourcing_status ?? 'NOT_ASSIGNED') !== 'PENDING_APPROVAL'
    && (record.sourcing_status ?? 'NOT_ASSIGNED') !== 'APPROVED'
    && Boolean(ruleFor(record))
    && (!record.procurement_method || new RegExp(mode === 'open' ? 'open.?tender' : 'restricted.?tender', 'i').test(`${record.procurement_method} ${record.procurement_method_display ?? ''}`)));
  const lots = records.filter((record) => selectedIds.includes(record.id));
  const available = eligibleRecords.filter((record) => !selectedIds.includes(record.id)
    && `${requestCode(record.id)} ${record.title} ${record.department_name ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  const titleValue = title || lots.map((record) => record.title).filter(Boolean).join(' and ');
  const minimumForLot = (record: RequisitionRecord) => ruleFor(record)?.minimum_quotes ?? 3;
  const suppliersReady = lots.length > 0 && lots.every((record) => (supplierAssignments[record.id]?.length ?? 0) >= minimumForLot(record));
  const attachmentReady = lots.length > 0 && lots.every((record) => Boolean(record.technical_specifications?.trim()) || (record.attachments ?? []).some((file) => attachmentChoices[`${record.id}-${file.id}`] ?? true));
  const closingDate = closingAt ? new Date(closingAt) : null;
  const deadlineReady = Boolean(closingDate && !Number.isNaN(closingDate.getTime()) && closingDate > new Date());
  const openingDate = openingAt ? new Date(openingAt) : null;
  const clarificationDate = clarificationAt ? new Date(clarificationAt) : null;
  const timingReady = Boolean(Number(bidValidity) > 0 && Number(completionDays) > 0
    && openingDate && closingDate && openingDate > closingDate
    && clarificationDate && closingDate && clarificationDate < closingDate);
  const securityReady = !securityRequired || (Number(securityPercent) > 0 && Number(securityValidity) > 0);
  const readiness = [
    [`Approved requisitions linked (${lots.length})`, lots.length > 0 && lots.every((record) => record.status === 'APPROVED')],
    ['Lots compiled with bill of quantities', lots.length > 0 && lots.every((record) => record.items.length > 0)],
    ['Specifications and files pulled', attachmentReady],
    ['Bid validity and completion period', timingReady],
    ['Bid security set', securityReady],
    ...(mode === 'restricted' ? [[`Bidders shortlisted (${lots.length ? Math.min(...lots.map(minimumForLot)) : 3}+ per lot)`, suppliersReady] as const] : [['Public advert set', true] as const]),
    ['Bidding rule chosen', Boolean(bidRule)],
    ...(mode === 'restricted' ? [['Tender title set', titleValue.trim().length >= 5] as const] : []),
    ['Submission closing date', deadlineReady],
  ] as const;
  const readyCount = readiness.filter(([, ready]) => ready).length;
  const readinessTotal = readiness.length;

  const setClosing = (value: string) => {
    setClosingAt(value);
    const closeDate = new Date(value);
    if (!Number.isNaN(closeDate.getTime())) {
      const openDate = new Date(closeDate.getTime() + 30 * 60_000);
      const clarificationDate = new Date(workingDate(-5, closeDate));
      const toLocalInput = (date: Date) => { const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000); return local.toISOString().slice(0, 16); };
      setOpeningAt(toLocalInput(openDate));
      setClarificationAt(toLocalInput(clarificationDate));
    }
  };
  const toggleSupplier = (recordId: number, supplierId: number, checked: boolean) => setSupplierAssignments((current) => {
    const previous = current[recordId] ?? [];
    return { ...current, [recordId]: checked ? [...new Set([...previous, supplierId])] : previous.filter((id) => id !== supplierId) };
  });
  const sameSuppliers = () => {
    const selected = [...new Set(Object.values(supplierAssignments).flat())];
    if (!selected.length) { setStatus('Select bidders for a lot first, then apply them to every lot.'); return; }
    setSupplierAssignments(Object.fromEntries(lots.map((record) => [record.id, selected])));
    setStatus('Selected bidders have been assigned to every lot.');
  };
  const useSavedShortlist = () => {
    const shortlist = Object.values(supplierAssignments).find((ids) => ids.length > 0);
    if (!shortlist) { setStatus('Choose bidders for one lot first to use that selection as a shortlist.'); return; }
    setSupplierAssignments((current) => Object.fromEntries(lots.map((record) => [record.id, current[record.id]?.length ? current[record.id] : shortlist])));
    setStatus('The first saved lot shortlist was copied to lots without bidders.');
  };
  const suggested = lots[0] && eligibleRecords.find((record) => !selectedIds.includes(record.id)
    && (record.department === lots[0].department || record.category === lots[0].category));
  const setItemEdit = (key: string, field: 'name' | 'quantity' | 'unit', value: string, record: RequisitionRecord, itemIndex: number) => {
    const item = record.items[itemIndex];
    const name = item.item_name || item.custom_name || item.catalogue_item_name || 'Item';
    setItemEdits((current) => ({ ...current, [key]: { ...(current[key] ?? { name, quantity: String(item.quantity), unit: item.unit || 'Each' }), [field]: value } }));
  };

  const openTender = mode === 'open';
  const methodLabel = openTender ? 'Open tender' : 'Restricted tender';
  return <DashboardPageLayout eyebrow={`Sourcing / Tenders / ${methodLabel} / New`} title={`Create ${methodLabel.toLowerCase()}`} description={`Compile one or more approved requisitions into one ${methodLabel.toLowerCase()}. Scope, bill of quantities, specifications and files come from the requisitions. Add the dates and ${openTender ? 'publish to all eligible suppliers' : 'publish to shortlisted bidders'}. It works the same with one requisition.`} controls={<><span className="rounded-full bg-[#efeaff] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7]">Method: {methodLabel}</span><span className="rounded-full bg-[#efeaff] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7]">{lots.length} requisitions · {lots.length} lots</span><span className="rounded-full border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-muted">Draft</span><button type="button" onClick={onViewDrafts} className="rounded-lg border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-content hover:bg-surface">Drafts</button><button type="button" onClick={onSwitchToOpen} className="rounded-lg border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-content hover:bg-surface">Switch to {openTender ? 'restricted' : 'open'}</button><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-content hover:bg-surface">Change route</button></>}>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(250px,0.72fr)]">
      <div className="min-w-0 space-y-4">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-lots-heading"><h2 id="rt-lots-heading" className="m-0 flex items-center gap-2 text-sm font-bold text-content">Requisitions in this tender <span className="rounded-full bg-emerald-100 px-2 py-1 text-[9px] font-semibold text-emerald-800">{lots.length ? '✓ Compiled' : 'Select requisitions'}</span></h2><p className="mb-0 mt-2 text-[10px] leading-4 text-muted">Each requisition becomes one lot. Only approved requisitions covered by an active {methodLabel.toLowerCase()} rule and without a submitted tender can be added.</p>
          <div className="mt-3 space-y-2">{lots.map((record) => <article key={record.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5"><div><p className="m-0 text-xs font-bold text-content">{requestCode(record.id)} · {record.title}</p><p className="mb-0 mt-1 text-[10px] text-muted">{record.department_name || 'Department not recorded'} · {record.items.length} items</p></div><button type="button" onClick={() => setSelectedIds((current) => current.filter((id) => id !== record.id))} className="text-[10px] font-semibold text-[#4b2ac7] underline">Remove</button></article>)}</div>
          {!lots.length && <p className="m-0 rounded-lg border border-dashed border-line p-3 text-[10px] text-muted">Select approved requisitions below to create tender lots.</p>}
          {available.length > 0 && <div className="grid gap-2 sm:grid-cols-[1fr_auto]"><input className={inputClass} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search approved requisitions" aria-label="Search approved requisitions" /><select className={inputClass} value="" aria-label="Add an approved requisition" onChange={(event) => { if (event.target.value) setSelectedIds((current) => [...current, Number(event.target.value)]); }}><option value="">+ Add requisition</option>{available.map((record) => <option key={record.id} value={record.id}>{requestCode(record.id)} · {record.title}</option>)}</select></div>}
          {suggested && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line p-3"><p className="m-0 text-[10px] text-content"><strong>Suggested to combine:</strong> {requestCode(suggested.id)} · {suggested.title}<span className="block text-muted">{suggested.department_name || 'Same category'} · same category and method</span></p><button type="button" onClick={() => setSelectedIds((current) => [...current, suggested.id])} className="rounded-lg bg-[#efeaff] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7]">+ Add to this tender</button></div>}
          {!eligibleRecords.length && <p className="mb-0 mt-3 text-[10px] text-amber-700">No approved requisitions match an active {methodLabel.toLowerCase()} rule.</p>}
          <p className="mb-0 mt-3 text-[10px] text-muted">Requisitions are not priced here. Prices come from the bidders’ bids.</p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-document-heading"><h2 id="rt-document-heading" className="m-0 flex items-center gap-2 text-sm font-bold text-content">Tender document <span className="rounded-full bg-emerald-100 px-2 py-1 text-[9px] font-semibold text-emerald-800">✓ Compiled from the requisitions</span></h2><label htmlFor="rt-title" className="mb-1 mt-3 block text-[10px] font-semibold text-content">Tender title <span className="text-red-600">*</span></label><input id="rt-title" className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={lots.length ? lots.map((record) => record.title).join(' and ') : 'Tender title'} /><p className="mb-0 mt-1 text-[9px] text-muted">Suggested from the requisitions. Bidders will see this.</p>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[480px] border-collapse text-left text-[10px]"><thead className="bg-table text-[9px] uppercase tracking-wide text-muted"><tr><th className="px-2 py-2">Bill of quantities</th><th className="px-2 py-2">Qty</th><th className="px-2 py-2">Unit</th></tr></thead><tbody>{lots.map((record, lotIndex) => <Fragment key={record.id}><tr className="bg-[#efeaff]"><th colSpan={3} className="px-2 py-2 text-[#4b2ac7]">Lot {lotIndex + 1} · {requestCode(record.id)} {record.title}</th></tr>{record.items.map((item, itemIndex) => { const key = `${record.id}-${item.id || itemIndex}`; const edited = itemEdits[key]; const itemName = edited?.name ?? item.item_name ?? item.custom_name ?? item.catalogue_item_name ?? 'Item'; const quantity = edited?.quantity ?? String(item.quantity); const unit = edited?.unit ?? item.unit ?? 'Each'; return <tr key={key} className="border-b border-line"><td className="px-2 py-2 text-content">{editingItems ? <input className={inputClass} value={itemName} onChange={(event) => setItemEdit(key, 'name', event.target.value, record, itemIndex)} /> : itemName}</td><td className="px-2 py-2 text-content">{editingItems ? <input className={inputClass} value={quantity} onChange={(event) => setItemEdit(key, 'quantity', event.target.value, record, itemIndex)} /> : quantity}</td><td className="px-2 py-2 text-content">{editingItems ? <input className={inputClass} value={unit} onChange={(event) => setItemEdit(key, 'unit', event.target.value, record, itemIndex)} /> : unit}</td></tr>; })}{!record.items.length && <tr><td colSpan={3} className="px-2 py-3 text-muted">This requisition has no billable items.</td></tr>}</Fragment>)}{!lots.length && <tr><td colSpan={3} className="px-2 py-5 text-center text-muted">Add requisitions to compile the bill of quantities.</td></tr>}</tbody></table></div>
          <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" onClick={() => setPreviewOpen(true)} className="rounded-lg bg-[#efeaff] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7]">Preview tender document</button><button type="button" onClick={() => setEditingItems((value) => !value)} className="text-[10px] font-semibold text-[#4b2ac7] underline">{editingItems ? 'Finish editing items' : 'Edit title or items'}</button></div><p className="mb-0 mt-2 text-[9px] text-muted">Changes apply to this tender only. The document is generated from what you see here.</p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-specs-heading"><h2 id="rt-specs-heading" className="m-0 flex items-center gap-2 text-sm font-bold text-content">Technical specifications and attachments <span className="rounded-full bg-emerald-100 px-2 py-1 text-[9px] font-semibold text-emerald-800">✓ Pulled from the requisitions</span></h2><p className="mb-0 mt-1 text-[10px] text-muted">Each lot carries its requisition’s specifications and files. Untick any file you do not want bidders to see.</p>{lots.map((record, index) => <div key={record.id} className="mt-3"><h3 className="m-0 text-[10px] font-bold text-content">Lot {index + 1} · {requestCode(record.id)} {record.title}</h3><div className="mt-2 rounded-lg bg-surface p-3"><span className="block text-[9px] text-muted">Technical specifications</span><p className="mb-0 mt-1 text-[10px] leading-4 text-content">{record.technical_specifications || record.justification || 'No technical specifications were included in this requisition.'}</p></div>{(record.attachments ?? []).map((file) => { const key = `${record.id}-${file.id}`; return <label key={key} className="flex cursor-pointer items-center gap-2 border-b border-line py-2 text-[10px]"><input type="checkbox" className="size-4 accent-[#704cf3]" checked={attachmentChoices[key] ?? !/internal|budget|confidential/i.test(file.original_name)} onChange={(event) => setAttachmentChoices((current) => ({ ...current, [key]: event.target.checked }))} /><strong className="text-content">{file.original_name}</strong><span className="text-muted">· from {requestCode(record.id)}</span></label>; })}</div>)}<label className="mt-3 inline-flex cursor-pointer rounded-lg bg-[#efeaff] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7]">+ Add another file<input type="file" multiple accept={fileTypes} className="sr-only" onChange={(event) => { const files = Array.from(event.target.files ?? []); setExtraFiles((current) => [...current, ...files]); }} /></label>{extraFiles.map((file, index) => <p key={`${file.name}-${index}`} className="mb-0 mt-1 text-[10px] text-muted">{file.name} · added to tender</p>)}</section>

        <section className="rounded-xl border border-[#704cf3] bg-panel p-4" aria-labelledby="rt-dates-heading"><h2 id="rt-dates-heading" className="m-0 flex items-center gap-2 text-sm font-bold text-content">Add the tender dates <span className="rounded-full bg-[#efeaff] px-2 py-1 text-[9px] font-semibold text-[#4b2ac7]">{deadlineReady ? 'Ready' : 'To complete'}</span></h2><label htmlFor="rt-closing" className="mb-1 mt-3 block text-[10px] font-semibold text-content">Submission closing date and time (EAT) <span className="text-red-600">*</span></label><input id="rt-closing" className={`${inputClass} max-w-sm`} type="datetime-local" min={new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)} value={closingAt} onChange={(event) => setClosing(event.target.value)} /><div className="mt-2 flex flex-wrap gap-2">{[15, 20].map((days) => <button key={days} type="button" onClick={() => setClosing(workingDate(days))} className="rounded-full border border-[#704cf3] px-3 py-2 text-[9px] font-semibold text-[#4b2ac7]">In {days} working days · {formatTenderDate(workingDate(days))}</button>)}</div><p className="mb-0 mt-1 text-[9px] font-semibold text-amber-700">Required before you can publish.</p><p className="mb-0 mt-2 text-[10px] leading-4 text-muted">{openTender ? 'Bids submitted after this time are blocked automatically. Suppliers see a countdown, and the system clock (EAT) decides, not their device.' : 'Only invited bidders can submit. Bids submitted after this time are blocked automatically. Bidders see a countdown, and the system clock (EAT) decides, not their device.'}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2"><div><label htmlFor="rt-opening" className="mb-1 block text-[10px] font-semibold text-content">Bid opening date and time (EAT) <span className="text-red-600">*</span></label><input id="rt-opening" className={inputClass} type="datetime-local" value={openingAt} onChange={(event) => setOpeningAt(event.target.value)} /><p className="mb-0 mt-1 text-[9px] text-muted">Suggested: 30 minutes after closing. Bids stay sealed until then.</p></div><div><label htmlFor="rt-clarifications" className="mb-1 block text-[10px] font-semibold text-content">Clarification questions close <span className="text-red-600">*</span></label><input id="rt-clarifications" className={inputClass} type="datetime-local" value={clarificationAt} onChange={(event) => setClarificationAt(event.target.value)} /><p className="mb-0 mt-1 text-[9px] text-muted">Suggested: 5 working days before closing.</p></div><div><label htmlFor="rt-validity" className="mb-1 block text-[10px] font-semibold text-content">Bid valid for (days) <span className="text-red-600">*</span></label><input id="rt-validity" className={inputClass} type="number" min="1" value={bidValidity} onChange={(event) => setBidValidity(event.target.value)} /><p className="mb-0 mt-1 text-[9px] text-muted">Default from procurement rules.</p></div><div><label htmlFor="rt-completion" className="mb-1 block text-[10px] font-semibold text-content">Completion period (days) <span className="text-red-600">*</span></label><input id="rt-completion" className={inputClass} type="number" min="1" value={completionDays} onChange={(event) => setCompletionDays(event.target.value)} /><p className="mb-0 mt-1 text-[9px] text-muted">From the requisitions.</p></div></div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3"><div className="flex items-center gap-2"><input id="rt-security-required" type="checkbox" className="size-4 accent-[#704cf3]" checked={securityRequired} onChange={(event) => setSecurityRequired(event.target.checked)} /><label htmlFor="rt-security-required" className="text-[10px] text-content"><strong>Bid security:</strong> {securityRequired ? 'required' : 'not required'}</label></div>{securityRequired && <div className="flex items-center gap-2 text-[10px] text-muted"><label htmlFor="rt-security-percent">Percent</label><input id="rt-security-percent" className="w-16 rounded border border-line bg-panel px-2 py-1 text-content" type="number" min="0.1" step="0.1" value={securityPercent} onChange={(event) => setSecurityPercent(event.target.value)} /><span>% · valid</span><input className="w-16 rounded border border-line bg-panel px-2 py-1 text-content" aria-label="Bid security validity in days" type="number" min="1" value={securityValidity} onChange={(event) => setSecurityValidity(event.target.value)} /><span>days</span></div>}<span className="text-[9px] text-muted">Default from procurement rules</span></div>
        </section>

        {openTender && <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-advert-heading"><h2 id="rt-advert-heading" className="m-0 flex items-center gap-2 text-sm font-bold text-content">Public advert <span className="rounded-full bg-emerald-100 px-2 py-1 text-[9px] font-semibold text-emerald-800">✓ Filled in automatically</span></h2><p className="mb-0 mt-1 text-[10px] text-muted">An open tender is advertised to every eligible supplier. Nothing needs to be shortlisted.</p><dl className="mb-0 mt-3 space-y-2 text-[10px]"><div><dt className="font-bold uppercase tracking-wide text-muted">Who sees it</dt><dd className="mb-0 mt-1 text-content">All registered, eligible suppliers in the opportunities list and by email alert for the matching category.</dd></div><div><dt className="font-bold uppercase tracking-wide text-muted">Visibility</dt><dd className="mb-0 mt-1 text-content">Public tender notice with the tender document and response deadlines.</dd></div></dl></section>}

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-rule-heading"><h2 id="rt-rule-heading" className="m-0 text-sm font-bold text-content">Bidding rule</h2><fieldset className="mt-3 border-0 p-0"><legend className="mb-2 text-[10px] font-semibold text-content">How bidders may respond</legend><div className="grid gap-2 sm:grid-cols-2"><label className={`flex cursor-pointer gap-2 rounded-lg border p-3 ${bidRule === 'sealed' ? 'border-[#704cf3] bg-violet-50/70' : 'border-line'}`}><input type="radio" name="restricted-bid-rule" className="mt-0.5 accent-[#704cf3]" checked={bidRule === 'sealed'} onChange={() => setBidRule('sealed')} /><span><strong className="block text-[10px] text-content">Sealed bids</strong><span className="mt-1 block text-[9px] text-muted">Bids remain confidential until the scheduled opening.</span></span></label><label className={`flex cursor-pointer gap-2 rounded-lg border p-3 ${bidRule === 'all-lots' ? 'border-[#704cf3] bg-violet-50/70' : 'border-line'}`}><input type="radio" name="restricted-bid-rule" className="mt-0.5 accent-[#704cf3]" checked={bidRule === 'all-lots'} onChange={() => setBidRule('all-lots')} /><span><strong className="block text-[10px] text-content">All lots together</strong><span className="mt-1 block text-[9px] text-muted">A bidder responds to every lot they are invited to.</span></span></label></div></fieldset></section>

        {!openTender && <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-bidders-heading"><h2 id="rt-bidders-heading" className="m-0 flex items-center gap-2 text-sm font-bold text-content">Shortlisted bidders <span className="rounded-full bg-[#efeaff] px-2 py-1 text-[9px] font-semibold text-[#4b2ac7]">To complete</span></h2><p className="mb-0 mt-1 text-[10px] text-muted">Choose bidders for each lot. Minimum {lots.length ? Math.max(...lots.map(minimumForLot)) : 3} per lot. Only invited bidders can see this tender. The supplier API currently provides active status but not pre-qualification status.</p><div className="mt-3 flex flex-wrap items-center gap-2"><label className="cursor-pointer rounded-full border border-line px-3 py-2 text-[9px] font-semibold text-content">Search active suppliers<input className="ml-2 max-w-40 bg-transparent outline-none" aria-label="Search active suppliers" placeholder="Search" value={supplierSearch} onChange={(event) => setSupplierSearch(event.target.value)} /></label><button type="button" onClick={useSavedShortlist} className="rounded-lg bg-[#efeaff] px-3 py-2 text-[9px] font-semibold text-[#4b2ac7]">Use saved shortlist</button><button type="button" onClick={sameSuppliers} className="rounded-full border border-[#704cf3] px-3 py-2 text-[9px] font-semibold text-[#4b2ac7]">Same bidders for every lot</button></div>{suppliersLoading && <p className="mt-3 text-xs text-muted" role="status">Loading active suppliers…</p>}{suppliersError && <p className="mt-3 text-xs text-red-600" role="alert">Active supplier list could not be loaded: {suppliersError}</p>}{!suppliersLoading && !suppliersError && <div className="mt-3 overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[520px] border-collapse text-left text-[10px]"><thead className="bg-table text-[9px] uppercase tracking-wide text-muted"><tr><th className="px-2 py-2">Supplier</th>{lots.map((record, index) => <th key={record.id} className="px-2 py-2 text-center">Lot {index + 1} · {record.title}</th>)}</tr></thead><tbody className="divide-y divide-line">{suppliers.filter((entry) => `${entry.name} ${entry.email}`.toLowerCase().includes(supplierSearch.toLowerCase())).map((entry) => <tr key={entry.id}><td className="px-2 py-2"><strong className="block text-content">{entry.name}</strong><span className="text-[9px] text-muted">Active supplier · check qualification</span></td>{lots.map((record) => <td key={record.id} className="px-2 py-2 text-center"><input type="checkbox" className="size-4 accent-[#704cf3]" aria-label={`Invite ${entry.name} to ${requestCode(record.id)}`} checked={(supplierAssignments[record.id] ?? []).includes(entry.id)} onChange={(event) => toggleSupplier(record.id, entry.id, event.target.checked)} /></td>)}</tr>)}{!suppliers.length && <tr><td colSpan={lots.length + 1} className="px-3 py-6 text-center text-muted">No active suppliers are available.</td></tr>}</tbody></table></div>}<p className="mb-0 mt-2 text-[9px] text-muted">Minimum per lot: {lots.length ? lots.map(minimumForLot).join(' / ') : '3'} bidder(s), based on the applicable procurement rule.</p></section>}

        {rulesLoading && <p className="m-0 text-[10px] text-muted" role="status">Loading procurement rules…</p>}{rulesError && <p className="m-0 text-[10px] text-red-600" role="alert">Procurement rules could not be loaded: {rulesError}</p>}{status && <p className="m-0 rounded-lg bg-amber-50 p-3 text-[10px] text-amber-800" role="status" aria-live="polite">{status}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted"><strong className="text-amber-700">{readinessTotal - readyCount} items left:</strong> {readiness.filter(([, ready]) => !ready).map(([label]) => label.toLowerCase()).join(', ') || 'Ready to publish.'}</p><div className="flex gap-2"><button type="button" onClick={onBack} className="rounded-lg border border-line px-3 py-2 text-[10px] font-semibold text-content">Cancel</button><button type="button" onClick={() => setStatus('Tender draft is available in this form only; draft saving is not connected to the tender service.')} className="rounded-lg border border-line px-3 py-2 text-[10px] font-semibold text-content">Save draft</button><button type="button" disabled={readyCount < readinessTotal || !titleValue.trim() || rulesLoading || Boolean(rulesError) || (!openTender && (suppliersLoading || Boolean(suppliersError)))} onClick={() => setStatus('Tender publishing, bid receipt, and supplier invitations are not connected to the backend yet. No tender was published.')} className="rounded-lg bg-[#704cf3] px-3 py-2 text-[10px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">Publish tender</button></div></div>
      </div>
      <aside className="space-y-3 xl:sticky xl:top-5"><section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="rt-readiness-heading"><div className="flex items-center justify-between"><h2 id="rt-readiness-heading" className="m-0 text-xs font-bold text-content">Readiness</h2><span className="text-[10px] font-semibold text-muted">{readyCount}/{readinessTotal}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#704cf3] transition-[width]" style={{ width: `${readyCount / readinessTotal * 100}%` }} /></div><ul className="mb-0 mt-3 space-y-2 p-0 text-[10px]">{readiness.map(([label, ready]) => <li key={label} className={`flex gap-2 ${ready ? 'text-emerald-700' : 'text-amber-700'}`}><span>{ready ? '✓' : '○'}</span><span>{label}</span></li>)}</ul></section><section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-xs font-bold text-content">What bidders receive</h2><ul className="mb-0 mt-2 space-y-1.5 pl-4 text-[10px] leading-4 text-muted"><li>{openTender ? 'A public tender notice available to eligible suppliers.' : 'An invitation to bid, sent to shortlisted suppliers only.'}</li><li>One tender document with its own number.</li><li>The lots, bill of quantities, specifications and files you ticked.</li><li>A countdown to the closing time. Late bids are blocked.</li><li>Bids stay sealed until the opening time.</li></ul></section><section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-xs font-bold text-content">Workflow</h2><dl className="mb-0 mt-2 space-y-2 text-[10px]"><div><dt className="font-bold uppercase tracking-wide text-muted">Requisitions</dt><dd className="mb-0 mt-0.5 text-content">{lots.length ? lots.map((record) => requestCode(record.id)).join(', ') : 'None selected'}</dd></div><div><dt className="font-bold uppercase tracking-wide text-muted">Method</dt><dd className="mb-0 mt-0.5 text-content">{methodLabel}</dd></div><div><dt className="font-bold uppercase tracking-wide text-muted">Lots</dt><dd className="mb-0 mt-0.5 text-content">{lots.length}</dd></div></dl><ol className="mb-0 mt-3 space-y-2 p-0 text-[10px]"><li className={lots.length ? 'text-emerald-700' : 'text-muted'}>✓ Requisitions approved</li><li className="text-emerald-700">✓ Method assigned: {methodLabel.toLowerCase()}</li><li className="font-semibold text-[#704cf3]">• Add dates and publish</li><li className="text-muted">○ Bidders submit sealed bids electronically</li><li className="text-muted">○ Bids close at the closing time</li><li className="text-muted">○ Bids opened at the stated time</li></ol></section></aside>
    </div>
    {previewOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreviewOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="rt-preview-heading" className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-panel p-5 shadow-xl"><div className="flex items-center justify-between gap-3"><div><h2 id="rt-preview-heading" className="m-0 text-base font-bold text-content">Tender document preview</h2><p className="mb-0 mt-1 text-xs text-muted">Draft preview · not published</p></div><button type="button" onClick={() => setPreviewOpen(false)} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content">Close</button></div><h3 className="mt-5 text-sm font-bold text-content">{titleValue || 'Tender title'}</h3>{lots.map((record, index) => <div key={record.id} className="mt-3"><h4 className="rounded bg-[#efeaff] px-3 py-2 text-xs font-bold text-[#4b2ac7]">Lot {index + 1} · {requestCode(record.id)} {record.title}</h4><ul className="mt-2 space-y-1 text-xs text-content">{record.items.map((item, itemIndex) => { const key = `${record.id}-${item.id || itemIndex}`; const edited = itemEdits[key]; return <li key={key}>{edited?.name ?? item.item_name ?? item.custom_name ?? item.catalogue_item_name} · {edited?.quantity ?? item.quantity} {edited?.unit ?? item.unit ?? 'Each'}</li>; })}</ul></div>)}<p className="mb-0 mt-4 text-xs text-muted">Submission closes: {formatTenderDate(closingAt)} EAT</p></section></div>}
  </DashboardPageLayout>;
}

export function RestrictedTenderWorkspace(props: Props) {
  return <TenderWorkspace {...props} mode="restricted" />;
}

export function OpenTenderWorkspace(props: Props) {
  return <TenderWorkspace {...props} mode="open" />;
}
