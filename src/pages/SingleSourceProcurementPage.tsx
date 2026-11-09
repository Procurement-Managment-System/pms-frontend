import { Fragment, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowRight, LuChevronDown, LuClipboardList, LuFileText, LuSearch, LuSend } from 'react-icons/lu';
import { procurementRulesApi, type ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { ProcurementMetricCard } from '../components/procurement/ProcurementMetricCard.tsx';
import { ProcurementWorkflowStages } from '../components/procurement/ProcurementWorkflowStages.tsx';
import { OpenTenderWorkspace, RestrictedTenderWorkspace } from './RestrictedTenderWorkspace.tsx';
import type { SourcingDraftRoute } from './SourcingDraftsPage.tsx';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const allowedDocumentTypes = ['application/pdf', 'image/jpeg', 'image/png'];
const allowedDocumentExtensions = /\.(pdf|jpe?g|png)$/i;

type RfqQuoteItem = {
  id: string;
  description: string;
  quantity: string;
  unit: string;
  specification: string;
};

type BatchRfqOverride = {
  closingAt?: string;
  supplierIds?: number[];
};

function requisitionId(value: string): number | null {
  const match = value.trim().match(/^(?:REQ-)?(\d+)$/i);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function recordDate(value?: string | null) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString();
}

function localDateTimeMin() {
  const date = new Date(Date.now() + 60_000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function requisitionValue(record: RequisitionRecord): number | null {
  if (record.estimated_total != null) {
    const value = Number(record.estimated_total);
    return Number.isFinite(value) ? value : null;
  }
  const amounts = record.items.map((item) => {
    if (item.unit_price == null || item.unit_price === '') return null;
    const value = Number(item.unit_price) * item.quantity;
    return Number.isFinite(value) ? value : null;
  });
  return amounts.length && amounts.every((amount) => amount !== null)
    ? amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0)
    : null;
}

function matchingSingleSourceRule(
  record: RequisitionRecord,
  rules: ProcurementRuleRecord[],
): ProcurementRuleRecord | undefined {
  const value = requisitionValue(record);
  if (value == null) return undefined;
  return rules
    .filter((rule) => ['single_source', 'direct'].includes(rule.procurement_method))
    .filter((rule) => {
      const min = Number(rule.min_amount);
      const max = rule.max_amount == null ? null : Number(rule.max_amount);
      return value >= min && (max == null || value <= max);
    })
    .sort((a, b) => Number(b.min_amount) - Number(a.min_amount))[0];
}

function matchingMethodRule(
  record: RequisitionRecord,
  rules: ProcurementRuleRecord[],
  methods: string[],
): ProcurementRuleRecord | undefined {
  const value = requisitionValue(record);
  if (value == null) return undefined;
  return rules
    .filter((rule) => methods.includes(rule.procurement_method))
    .filter((rule) => {
      const min = Number(rule.min_amount);
      const max = rule.max_amount == null ? null : Number(rule.max_amount);
      return value >= min && (max == null || value <= max);
    })
    .sort((a, b) => Number(b.min_amount) - Number(a.min_amount))[0];
}

function RfqOverviewPanel({
  records,
  selectedRecords,
  selectedIds,
  reviewOpen,
  onToggle,
  onToggleAll,
  onClear,
  onReview,
  onCloseReview,
  onOpen,
}: {
  records: RequisitionRecord[];
  selectedRecords: RequisitionRecord[];
  selectedIds: number[];
  reviewOpen: boolean;
  onToggle: (id: number, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  onClear: () => void;
  onReview: () => void;
  onCloseReview: () => void;
  onOpen: (record: RequisitionRecord) => void;
}) {
  const allSelected = records.length > 0 && records.every((record) => selectedIds.includes(record.id));

  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 dark:border-violet-900 dark:bg-violet-950/30">
        <p className="m-0 text-xs text-content">
          <strong>{selectedIds.length} RFQ / RFP routes selected</strong>
          <span className="text-muted"> · Review method assignments</span>
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClear} className="rounded-md border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">
            Clear
          </button>
          <button type="button" onClick={onReview} className="rounded-md bg-[#704cf3] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5d3de0]">
            Review and send ({selectedIds.length})
          </button>
        </div>
      </div>

      {records.length ? (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[840px] border-collapse text-left text-xs">
            <thead className="bg-table text-muted">
              <tr>
                <th className="w-12 px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all RFQ and RFP routes"
                    checked={allSelected}
                    onChange={(event) => onToggleAll(event.target.checked)}
                    className="h-4 w-4 accent-[#704cf3]"
                  />
                </th>
                {['RFQ / RFP', 'Requisition', 'Method status', 'Suppliers', 'Closing (EAT)', 'Action'].map((heading) => (
                  <th key={heading} className="px-3 py-3 text-[10px] font-semibold uppercase tracking-wide">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => {
                const status = record.sourcing_status === 'DRAFT'
                  ? 'Method draft'
                  : record.sourcing_status === 'PENDING_APPROVAL'
                    ? 'Method pending approval'
                    : record.sourcing_status === 'APPROVED'
                      ? 'Approved method'
                      : 'Route assigned';
                return (
                  <tr key={record.id} className="border-t border-line text-content hover:bg-surface/70">
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${record.title}`}
                        checked={selectedIds.includes(record.id)}
                        onChange={(event) => onToggle(record.id, event.target.checked)}
                        className="h-4 w-4 accent-[#704cf3]"
                      />
                    </td>
                    <td className="min-w-56 px-3 py-3">
                      <strong className="block">{record.title}</strong>
                      <span className="mt-1 block text-[10px] text-muted">Reference assigned on publish</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-medium">{requestCode(record.id)}</td>
                    <td className="px-3 py-3"><span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">{status}</span></td>
                    <td className="px-3 py-3 text-muted">Not connected</td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted">Not scheduled</td>
                    <td className="px-3 py-3">
                      <button type="button" onClick={() => onOpen(record)} className="text-xs font-semibold text-[#168abb] underline underline-offset-2 hover:text-[#0d6e9d]">
                        {record.sourcing_status === 'DRAFT' ? 'Edit' : 'Open'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-line px-4 py-8 text-center">
          <p className="m-0 text-sm font-semibold text-content">No RFQ routes are available yet.</p>
          <p className="mb-0 mt-2 text-xs text-muted">Assign an RFQ or RFP method to an approved requisition to see it here.</p>
        </div>
      )}

      {reviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={(event) => { if (event.target === event.currentTarget) onCloseReview(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="rfq-review-title" className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="rfq-review-title" className="m-0 text-base font-bold text-content">Review selected RFQs</h2>
                <p className="mb-0 mt-1 text-xs text-muted">{selectedRecords.length ? `${selectedRecords.length} requisition route(s) selected.` : 'Select one or more RFQ or RFP routes from the table to review them.'}</p>
              </div>
              <button type="button" onClick={onCloseReview} aria-label="Close RFQ review" className="rounded-md px-2 py-1 text-lg leading-none text-muted hover:bg-surface hover:text-content">×</button>
            </div>
            {selectedRecords.length > 0 && (
              <ul className="my-4 max-h-48 space-y-2 overflow-y-auto rounded-lg border border-line bg-surface p-3 text-xs text-content">
                {selectedRecords.map((record) => <li key={record.id} className="flex justify-between gap-3"><span>{record.title}</span><span className="shrink-0 text-muted">{requestCode(record.id)}</span></li>)}
              </ul>
            )}
            <p className="mb-0 mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              RFQ publishing and supplier invitations are not connected yet, so this review will not send invitations.
            </p>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={onCloseReview} className="rounded-lg bg-[#704cf3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5d3de0]">Back to RFQs</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function ReadyToConvertPanel({
  records,
  selectedIds,
  onToggle,
  onToggleAll,
  onCombineRfq,
  onSeparateRfqs,
  onConvert,
}: {
  records: RequisitionRecord[];
  selectedIds: number[];
  onToggle: (id: number, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
  onCombineRfq: () => void;
  onSeparateRfqs: () => void;
  onConvert: (record: RequisitionRecord) => void;
}) {
  const allSelected = records.length > 0 && records.every((record) => selectedIds.includes(record.id));
  const selectedRecords = records.filter((record) => selectedIds.includes(record.id));
  const selectedAreRfq = selectedRecords.length > 0 && selectedRecords.every((record) => /rfq|quotation/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`));
  const selectedAreRfp = selectedRecords.length > 0 && selectedRecords.every((record) => /rfp|proposal/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`));

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="ready-to-convert-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ready-to-convert-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content">Ready to convert <span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">{records.length}</span></h2>
          <p className="mb-0 mt-2 text-xs text-muted">Approved requisitions with a sourcing method. Select RFQ requisitions to create one combined draft or separate drafts.</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!selectedAreRfq} onClick={onCombineRfq} className="rounded-lg bg-[#704cf3] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#5d3de0] disabled:cursor-not-allowed disabled:opacity-45">Combine selected into one RFQ{selectedRecords.length ? ` (${selectedRecords.length})` : ''}</button>
        <button type="button" disabled={!selectedAreRfq || selectedRecords.length < 2} onClick={onSeparateRfqs} className="rounded-lg bg-[#efeaff] px-4 py-2.5 text-xs font-bold text-[#4b2ac7] hover:bg-[#e3dbff] disabled:cursor-not-allowed disabled:opacity-45">Create separate RFQs{selectedRecords.length ? ` (${selectedRecords.length})` : ''}</button>
        <button type="button" disabled title="The combined RFP builder is not available yet." className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-bold text-content disabled:cursor-not-allowed disabled:opacity-45">Combine selected into one RFP</button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead className="bg-table text-muted"><tr>
            <th className="w-12 px-3 py-2.5"><input type="checkbox" aria-label="Select all ready requisitions" className="size-4 accent-[#704cf3]" checked={allSelected} onChange={(event) => onToggleAll(event.target.checked)} /></th>
            {['Requisition', 'Method', 'Approval', 'Action'].map((heading) => <th key={heading} className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wide">{heading}</th>)}
          </tr></thead>
          <tbody>
            {records.map((record) => {
              const methodText = `${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`;
              const isRfp = /rfp|proposal/i.test(methodText);
              return <tr key={record.id} className="border-t border-line text-content hover:bg-surface/70">
                <td className="px-3 py-3"><input type="checkbox" aria-label={`Select ${requestCode(record.id)} for conversion`} className="size-4 accent-[#704cf3]" checked={selectedIds.includes(record.id)} onChange={(event) => onToggle(record.id, event.target.checked)} /></td>
                <td className="px-3 py-3"><strong className="block">{record.title}</strong><span className="mt-1 block text-[10px] text-muted">{requestCode(record.id)} · {record.department_name || 'Department not recorded'}</span></td>
                <td className="px-3 py-3"><span className="rounded-full bg-[#efeaff] px-2.5 py-1 text-[10px] font-semibold text-[#4b2ac7]">{record.procurement_method_display || (isRfp ? 'RFP' : 'RFQ')}</span></td>
                <td className="px-3 py-3 text-muted">Approved method</td>
                <td className="px-3 py-3"><button type="button" onClick={() => onConvert(record)} className="rounded-lg bg-[#704cf3] px-3.5 py-2.5 text-[11px] font-bold text-white hover:bg-[#5d3de0]">Convert to {isRfp ? 'RFP' : 'RFQ'}</button></td>
              </tr>;
            })}
            {!records.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-muted">No approved requisitions are ready to convert.</td></tr>}
          </tbody>
        </table>
      </div>
      {selectedAreRfp && <p className="mb-0 mt-2 text-[10px] text-muted">Combined RFP creation is not available yet.</p>}
    </section>
  );
}

function workingDayDeadline(days: number) {
  const date = new Date();
  date.setHours(17, 0, 0, 0);
  let remaining = days;
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) remaining -= 1;
  }
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function internalAttachmentName(name: string) {
  return /(internal|budget|confidential|not.?shared|cost.?note)/i.test(name);
}

function RfqCreationWorkspace({
  records,
  initialIds,
  suppliers,
  suppliersLoading,
  suppliersError,
  rules,
  onBack,
  onViewDrafts,
}: {
  records: RequisitionRecord[];
  initialIds: number[];
  suppliers: ProcurementSupplier[];
  suppliersLoading: boolean;
  suppliersError: string;
  rules: ProcurementRuleRecord[];
  onBack: () => void;
  onViewDrafts: () => void;
}) {
  const [lotIds, setLotIds] = useState(initialIds);
  const [rfqTitle, setRfqTitle] = useState('');
  const [closingAt, setClosingAt] = useState('');
  const [quotationValidityDays, setQuotationValidityDays] = useState('30');
  const [deliveryDays, setDeliveryDays] = useState('14');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('30 days after delivery and invoice');
  const [supplierLotRule, setSupplierLotRule] = useState<'any' | 'all'>('any');
  const [supplierAssignments, setSupplierAssignments] = useState<Record<number, number[]>>({});
  const [attachmentChoices, setAttachmentChoices] = useState<Record<string, boolean>>({});
  const [additionalFiles, setAdditionalFiles] = useState<File[]>([]);
  const [editingItems, setEditingItems] = useState(false);
  const [itemOverrides, setItemOverrides] = useState<Record<number, RfqQuoteItem[]>>({});
  const [status, setStatus] = useState('');

  const lots = records.filter((record) => lotIds.includes(record.id));
  const availableLots = records.filter((record) => record.status === 'APPROVED' && !lotIds.includes(record.id));
  const anchorLot = lots[0];
  const suggestedLot = availableLots.find((record) => anchorLot && (record.category === anchorLot.category || record.department === anchorLot.department)) ?? availableLots[0];
  const commonCampus = lots.length && lots.every((record) => record.campus && record.campus === lots[0].campus) ? lots[0].campus ?? '' : '';
  const shownDeliveryLocation = deliveryLocation || commonCampus;
  const compiledTitle = lots.map((record) => record.title).filter(Boolean).join(' and ');
  const displayedTitle = rfqTitle || compiledTitle;
  const itemsForLot = (record: RequisitionRecord): RfqQuoteItem[] => itemOverrides[record.id] ?? record.items.map((item, index) => ({
    id: `lot-${record.id}-${item.id || index}`,
    description: item.item_name || item.custom_name || item.catalogue_item_name || '',
    quantity: String(item.quantity ?? ''),
    unit: item.unit || 'Each',
    specification: item.custom_details || item.notes || '',
  }));
  const minimumForLot = (record: RequisitionRecord) => matchingMethodRule(record, rules, ['rfq'])?.minimum_quotes ?? 3;
  const lotsWithItems = lots.filter((record) => itemsForLot(record).length > 0 && itemsForLot(record).every((item) => item.description.trim() && Number(item.quantity) > 0));
  const everyLotHasSuppliers = lots.length > 0 && lots.every((record) => (supplierAssignments[record.id]?.length ?? 0) >= minimumForLot(record));
  const closingDate = closingAt ? new Date(closingAt) : null;
  const deadlineReady = Boolean(closingDate && !Number.isNaN(closingDate.getTime()) && closingDate > new Date());
  const readiness = [
    [`Approved requisitions linked (${lots.length})`, lots.length > 0 && lots.every((record) => record.status === 'APPROVED')],
    ['Lots compiled with items', lots.length > 0 && lotsWithItems.length === lots.length],
    ['Specifications and files pulled', lots.length > 0],
    ['Quotation validity and delivery', Number(quotationValidityDays) > 0 && Number(deliveryDays) > 0 && Boolean(shownDeliveryLocation.trim())],
    ['Every lot has 3+ suppliers', everyLotHasSuppliers],
    ['Quoting rule chosen', Boolean(supplierLotRule)],
    ['Closing date and time', deadlineReady],
  ] as const;
  const readyCount = readiness.filter(([, ready]) => ready).length;
  const removeLot = (id: number) => setLotIds((current) => current.filter((lotId) => lotId !== id));
  const addLot = (id: number) => setLotIds((current) => current.includes(id) ? current : [...current, id]);
  const updateLotItem = (recordId: number, itemId: string, field: keyof Omit<RfqQuoteItem, 'id'>, value: string) => {
    const record = lots.find((entry) => entry.id === recordId);
    if (!record) return;
    const currentItems = itemsForLot(record);
    setItemOverrides((current) => ({ ...current, [recordId]: currentItems.map((item) => item.id === itemId ? { ...item, [field]: value } : item) }));
  };
  const toggleSupplierForLot = (recordId: number, supplierId: number, checked: boolean) => {
    setSupplierAssignments((current) => {
      const existing = current[recordId] ?? [];
      return { ...current, [recordId]: checked ? [...new Set([...existing, supplierId])] : existing.filter((id) => id !== supplierId) };
    });
  };
  const fillSameSuppliers = () => {
    const selected = [...new Set(Object.values(supplierAssignments).flat())];
    if (!selected.length) {
      setStatus('Choose suppliers for at least one lot first, then use this quick fill.');
      return;
    }
    setSupplierAssignments(Object.fromEntries(lots.map((record) => [record.id, selected])));
    setStatus('The selected suppliers are now assigned to every lot.');
  };
  const suggestedClosing = (days: number) => {
    const value = workingDayDeadline(days);
    setClosingAt(value);
  };
  const chooseAdditionalFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const accepted = Array.from(files).filter((file) => allowedDocumentExtensions.test(file.name) && file.size <= MAX_DOCUMENT_SIZE);
    if (accepted.length !== files.length) setStatus('Only PDF, JPG, JPEG, and PNG attachments up to 10 MB can be added.');
    setAdditionalFiles((current) => [...current, ...accepted]);
  };
  const formattedDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kampala' }).format(date);
  };

  return (
    <DashboardPageLayout
      eyebrow="Sourcing / RFQs / New"
      title="Create RFQ"
      description="Compile one or more approved requisitions into a single RFQ document. Items, technical specifications and attachments come from the requisitions automatically. Add the closing date, choose suppliers for each lot, and publish."
      controls={<><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">Method: RFQ</span><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">{lots.length} requisitions · {lots.length} lots</span><span className="rounded-full border border-line bg-panel px-3 py-2 text-xs font-semibold text-muted">Draft</span><button type="button" onClick={onViewDrafts} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Drafts</button><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Sourcing Overview</button></>}
    >
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(270px,0.78fr)]">
        <div className="min-w-0 space-y-4">
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-lots-heading">
            <h2 id="rfq-lots-heading" className="m-0 flex flex-wrap items-center gap-3 text-base font-bold text-content">Requisitions in this RFQ <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${lots.length && lotsWithItems.length === lots.length ? 'bg-emerald-100 text-emerald-800' : 'bg-surface text-muted'}`}>{lots.length && lotsWithItems.length === lots.length ? '✓ Compiled' : 'Select requisitions'}</span></h2>
            <p className="mb-0 mt-2 text-xs leading-5 text-muted">Each requisition becomes one lot in the RFQ document. Only approved requisitions with the RFQ method and no RFQ yet can be added. With a single requisition, lot labels and the supplier grid collapse into a simple list.</p>
            <div className="mt-3 space-y-2">
              {lots.map((record) => <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel px-3 py-3"><div><p className="m-0 text-sm font-bold text-content">{requestCode(record.id)} · {record.department_name || record.campus || record.category || 'Department not recorded'}{lots.length > 1 && <span className="ml-2 text-xs font-semibold text-[#4b2ac7]">Lot {lots.findIndex((lot) => lot.id === record.id) + 1}</span>}</p><p className="mb-0 mt-1 text-xs text-muted">{record.category || record.department_name || 'Requisition'} · {record.items.length} item{record.items.length === 1 ? '' : 's'}</p></div><button type="button" onClick={() => removeLot(record.id)} className="text-xs font-semibold text-[#4b2ac7] underline">Remove</button></div>)}
              {!lots.length && <p className="m-0 rounded-lg bg-surface p-3 text-xs text-muted">No requisitions have been added yet. Add an approved requisition with the RFQ method below.</p>}
            </div>
            {suggestedLot ? <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line p-3"><div><p className="m-0 text-xs font-semibold text-content">{lots.length ? 'Suggested to combine: ' : 'Available to add: '}{requestCode(suggestedLot.id)} · {suggestedLot.title}</p><p className="mb-0 mt-1 text-[10px] text-muted">{suggestedLot.department_name || suggestedLot.campus || suggestedLot.category || 'Approved requisition'} · {suggestedLot.items.length} items · same RFQ method</p></div><button type="button" onClick={() => addLot(suggestedLot.id)} className="rounded-lg bg-[#efeaff] px-4 py-2.5 text-xs font-semibold text-[#4b2ac7] hover:bg-[#e3dbff]">+ Add to this RFQ</button></div> : <p className="mb-0 mt-3 text-xs text-muted">No additional approved requisitions with the RFQ method are available to add.</p>}
            <p className="mb-0 mt-3 text-xs text-muted">Requisitions are not priced. Prices come from suppliers’ quotations.</p>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-document-heading">
            <h2 id="rfq-document-heading" className="m-0 flex flex-wrap items-center gap-2 text-base font-bold text-content">RFQ document <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">✓ Compiled from the requisitions</span></h2>
            <label htmlFor="compiled-rfq-title" className="mb-2 mt-4 block text-xs font-semibold text-content">RFQ title <span className="text-red-600">*</span></label>
            <input id="compiled-rfq-title" className={inputClassName} maxLength={150} value={displayedTitle} onChange={(event) => setRfqTitle(event.target.value)} placeholder="Enter an RFQ title suppliers will see" />
            <p className="mb-0 mt-1 text-xs text-muted">Suggested from the requisitions. Suppliers will see this.</p>
            <div className="mt-4 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[500px] border-collapse text-left text-xs"><thead className="bg-table text-[10px] uppercase tracking-wide text-muted"><tr>{['Item', 'Qty', 'Unit'].map((heading) => <th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>)}</tr></thead><tbody>
                {lots.flatMap((record, lotIndex) => [<tr key={`lot-${record.id}`} className="bg-[#efeaff]"><td colSpan={3} className="px-3 py-2.5 font-bold text-[#4b2ac7]">Lot {lotIndex + 1} · {requestCode(record.id)} {record.title}</td></tr>, ...itemsForLot(record).map((item, itemIndex) => <tr key={item.id} className="border-t border-line"><td className="px-3 py-2.5 text-content">{editingItems ? <input className={inputClassName} value={item.description} onChange={(event) => updateLotItem(record.id, item.id, 'description', event.target.value)} aria-label={`Lot ${lotIndex + 1} item ${itemIndex + 1} description`} /> : item.description}</td><td className="px-3 py-2.5 text-content">{editingItems ? <input className={inputClassName} type="number" min="1" value={item.quantity} onChange={(event) => updateLotItem(record.id, item.id, 'quantity', event.target.value)} aria-label={`Lot ${lotIndex + 1} item ${itemIndex + 1} quantity`} /> : item.quantity}</td><td className="px-3 py-2.5 text-content">{editingItems ? <input className={inputClassName} value={item.unit} onChange={(event) => updateLotItem(record.id, item.id, 'unit', event.target.value)} aria-label={`Lot ${lotIndex + 1} item ${itemIndex + 1} unit`} /> : item.unit}</td></tr>)])}
                {!lots.length && <tr><td colSpan={3} className="px-3 py-8 text-center text-xs text-muted">Add requisitions to compile the RFQ document.</td></tr>}
              </tbody></table>
            </div>
            <button type="button" onClick={() => setEditingItems((value) => !value)} className="mt-3 text-xs font-semibold text-[#4b2ac7] underline">{editingItems ? 'Done editing items' : 'Edit title or items'}</button><span className="ml-2 text-[10px] text-muted">Changes apply to this RFQ only.</span>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-spec-files-heading">
            <h2 id="rfq-spec-files-heading" className="m-0 flex flex-wrap items-center gap-2 text-base font-bold text-content">Technical specifications and attachments <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">✓ Pulled from the requisitions</span></h2>
            <p className="mb-0 mt-2 text-xs text-muted">Each lot carries its requisition’s specifications and files. Uncheck any file you do not want suppliers to see.</p>
            <div className="mt-4 space-y-5">
              {lots.map((record, lotIndex) => <section key={record.id} aria-label={`Lot ${lotIndex + 1} specifications`}>
                {lots.length > 1 && <h3 className="mb-2 mt-0 text-xs font-bold text-content">Lot {lotIndex + 1} · {requestCode(record.id)} {record.title}</h3>}
                {record.technical_specifications?.trim() ? <div className="rounded-lg bg-surface p-3"><p className="m-0 text-[10px] text-muted">Technical specifications</p><p className="mb-0 mt-1 whitespace-pre-wrap text-xs text-content">{record.technical_specifications}</p></div> : <p className="mb-0 text-xs text-muted">No technical specifications were attached to this requisition.</p>}
                <div className="mt-2 divide-y divide-line">
                  {(record.attachments ?? []).map((file) => {
                    const key = `${record.id}-${file.id}`;
                    const internal = internalAttachmentName(file.original_name);
                    const checked = attachmentChoices[key] ?? !internal;
                    return <label key={key} className="flex cursor-pointer items-center gap-3 py-2.5 text-xs"><input type="checkbox" className="size-4 accent-[#704cf3]" checked={checked} onChange={(event) => setAttachmentChoices((current) => ({ ...current, [key]: event.target.checked }))} /><span><span className="font-semibold text-content">{file.original_name}</span><span className="text-muted"> · from {requestCode(record.id)}{internal ? ' · internal, not shared by default' : ''}</span></span></label>;
                  })}
                </div>
              </section>)}
              {additionalFiles.map((file, index) => <div key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-xs"><span className="truncate font-semibold text-content">{file.name}</span><button type="button" onClick={() => setAdditionalFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))} className="text-[#4b2ac7] underline">Remove</button></div>)}
            </div>
            <label htmlFor="rfq-additional-files" className="mt-3 inline-flex cursor-pointer rounded-lg bg-[#efeaff] px-4 py-2.5 text-xs font-semibold text-[#4b2ac7] hover:bg-[#e3dbff]">+ Add another file<input id="rfq-additional-files" className="sr-only" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => { chooseAdditionalFiles(event.target.files); event.currentTarget.value = ''; }} /></label>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-quote-rules-heading">
            <h2 id="rfq-quote-rules-heading" className="m-0 text-base font-bold text-content">How suppliers quote</h2>
            <fieldset className="mt-3 border-0 p-0"><legend className="mb-2 text-xs font-semibold text-content">Suppliers may quote</legend><div className="grid gap-2 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${supplierLotRule === 'any' ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="rfq-lot-quote-rule" className="mt-0.5 accent-[#704cf3]" checked={supplierLotRule === 'any'} onChange={() => setSupplierLotRule('any')} /><span><strong className="block text-xs text-content">For any lots they choose</strong><span className="mt-1 block text-[10px] text-muted">A supplier can quote for one lot or both.</span></span></label>
              <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${supplierLotRule === 'all' ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="rfq-lot-quote-rule" className="mt-0.5 accent-[#704cf3]" checked={supplierLotRule === 'all'} onChange={() => setSupplierLotRule('all')} /><span><strong className="block text-xs text-content">For all lots together</strong><span className="mt-1 block text-[10px] text-muted">A supplier must quote every lot they are invited to.</span></span></label>
            </div></fieldset>
          </section>

          <section className="rounded-xl border border-[#704cf3] bg-panel p-5" aria-labelledby="rfq-deadline-heading">
            <h2 id="rfq-deadline-heading" className="m-0 flex flex-wrap items-center gap-2 text-base font-bold text-content">Add the RFQ details <span className="rounded-full bg-[#efeaff] px-2.5 py-1 text-[10px] font-semibold text-[#4b2ac7]">{deadlineReady ? 'Ready' : 'To complete'}</span></h2>
            <label htmlFor="single-rfq-closing" className="mb-2 mt-4 block text-xs font-semibold text-content">Closing date and time (EAT) <span className="text-red-600">*</span></label>
            <input id="single-rfq-closing" className={`${inputClassName} max-w-sm`} type="datetime-local" min={localDateTimeMin()} value={closingAt} onChange={(event) => setClosingAt(event.target.value)} />
            <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => suggestedClosing(5)} className="rounded-full border border-[#704cf3] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#efeaff]">In 5 working days · {formattedDate(workingDayDeadline(5))}</button><button type="button" onClick={() => suggestedClosing(10)} className="rounded-full border border-[#704cf3] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#efeaff]">In 10 working days · {formattedDate(workingDayDeadline(10))}</button></div>
            {!deadlineReady && <p className="mb-0 mt-2 text-[10px] font-semibold text-amber-700">Required before you can publish.</p>}
            <p className="mb-0 mt-2 text-xs text-muted">Quotations submitted after this time are blocked automatically. Suppliers see a countdown, and the system clock (EAT) decides, not their device.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="rfq-validity" className="mb-2 block text-xs font-semibold text-content">Quotation valid for (days) <span className="text-red-600">*</span></label><input id="rfq-validity" className={inputClassName} type="number" min="1" value={quotationValidityDays} onChange={(event) => setQuotationValidityDays(event.target.value)} /><p className="mb-0 mt-1 text-[10px] text-muted">Default from procurement rules.</p></div>
              <div><label htmlFor="rfq-delivery-days" className="mb-2 block text-xs font-semibold text-content">Delivery within (days) <span className="text-red-600">*</span></label><input id="rfq-delivery-days" className={inputClassName} type="number" min="1" value={deliveryDays} onChange={(event) => setDeliveryDays(event.target.value)} /><p className="mb-0 mt-1 text-[10px] text-muted">Default from procurement rules.</p></div>
              <div><label htmlFor="rfq-delivery-location" className="mb-2 block text-xs font-semibold text-content">Delivery location <span className="text-red-600">*</span></label><input id="rfq-delivery-location" className={inputClassName} value={shownDeliveryLocation} onChange={(event) => setDeliveryLocation(event.target.value)} placeholder="e.g. Head office, Kampala" /><p className="mb-0 mt-1 text-[10px] text-muted">From the requisitions when a common location is available.</p></div>
              <div><label htmlFor="rfq-payment-terms" className="mb-2 block text-xs font-semibold text-content">Payment terms</label><input id="rfq-payment-terms" className={inputClassName} value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} /><p className="mb-0 mt-1 text-[10px] text-muted">Default from procurement rules.</p></div>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-supplier-matrix-heading">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="rfq-supplier-matrix-heading" className="m-0 flex items-center gap-2 text-base font-bold text-content">Suppliers <span className="rounded-full bg-[#efeaff] px-2.5 py-1 text-[10px] font-semibold text-[#4b2ac7]">Suggested for you</span></h2><p className="mb-0 mt-2 text-xs text-muted">Tick which suppliers are invited to which lot. A supplier only sees the lots they are invited to, and gets one invitation.</p></div><button type="button" onClick={fillSameSuppliers} className="rounded-full border border-[#704cf3] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#efeaff]">Same suppliers for every lot</button></div>
            {suppliersLoading && <p className="mb-0 mt-3 text-xs text-muted" role="status">Loading active suppliers…</p>}
            {suppliersError && <p className="mb-0 mt-3 text-xs text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>}
            {!suppliersLoading && !suppliersError && <div className="mt-3 overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[560px] border-collapse text-left text-xs"><thead className="bg-table text-[10px] uppercase tracking-wide text-muted"><tr><th className="px-3 py-2.5">Supplier</th>{lots.map((record, index) => <th key={record.id} className="px-3 py-2.5 text-center">{lots.length === 1 ? 'RFQ lot' : `Lot ${index + 1} · ${record.title}`}</th>)}</tr></thead><tbody className="divide-y divide-line">{suppliers.map((entry) => <tr key={entry.id}><td className="px-3 py-2.5"><span className="block font-semibold text-content">{entry.name}</span><span className="block text-[10px] text-muted">{entry.email}</span></td>{lots.map((record) => <td key={record.id} className="px-3 py-2.5 text-center"><input type="checkbox" className="size-4 accent-[#704cf3]" aria-label={`Invite ${entry.name} to ${requestCode(record.id)}`} checked={(supplierAssignments[record.id] ?? []).includes(entry.id)} onChange={(event) => toggleSupplierForLot(record.id, entry.id, event.target.checked)} /></td>)}</tr>)}{!suppliers.length && <tr><td colSpan={lots.length + 1} className="px-3 py-8 text-center text-xs text-muted">No active suppliers are available.</td></tr>}</tbody></table></div>}
            <p className="mb-0 mt-2 text-[10px] text-muted">Minimum per lot: {lots.length && lots.every((record) => minimumForLot(record) === minimumForLot(lots[0])) ? minimumForLot(lots[0]) : 'based on the RFQ rule for each requisition'} supplier(s).</p>
          </section>
          {status && <p className="mb-0 rounded-lg bg-amber-50 p-3 text-xs text-amber-800" role="status" aria-live="polite">{status}</p>}
          <div className="flex flex-wrap justify-end gap-3"><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Cancel</button><button type="button" disabled={readyCount < 7 || !displayedTitle.trim()} onClick={() => setStatus('RFQ publishing is not connected to the backend yet. No RFQ was published.')} className="rounded-lg bg-[#704cf3] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#5d3de0] disabled:cursor-not-allowed disabled:opacity-45">Publish RFQ</button></div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-5">
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-readiness-sidebar-heading"><div className="flex items-center justify-between"><h2 id="rfq-readiness-sidebar-heading" className="m-0 text-base font-bold text-content">Readiness</h2><span className="text-xs font-semibold text-muted">{readyCount}/7</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#704cf3] transition-[width]" style={{ width: `${readyCount / 7 * 100}%` }} /></div><ul className="mb-0 mt-4 space-y-2.5 p-0 text-xs">{readiness.map(([label, ready]) => <li key={label} className={`flex items-start gap-2 ${ready ? 'text-emerald-700' : 'text-amber-700'}`}><span aria-hidden="true" className="font-bold">{ready ? '✓' : '○'}</span><span>{label}</span></li>)}</ul></section>
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-suppliers-receive-heading"><h2 id="rfq-suppliers-receive-heading" className="m-0 text-sm font-bold text-content">What suppliers receive</h2><ul className="mb-0 mt-3 space-y-2 pl-4 text-xs leading-5 text-muted"><li>One RFQ document with its own number.</li><li>Only the lots they were invited to, with those lots’ specifications and files.</li><li>Never your budget or the internal files you unticked.</li><li>One invitation per supplier, even if invited to multiple lots.</li><li>A countdown to the closing time. After it, submissions are blocked.</li></ul></section>
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-workflow-summary-heading"><h2 id="rfq-workflow-summary-heading" className="m-0 text-sm font-bold text-content">Workflow</h2><dl className="mb-0 mt-3 space-y-2 text-xs"><div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Requisitions</dt><dd className="mb-0 mt-0.5 text-content">{lots.length ? lots.map((record) => requestCode(record.id)).join(', ') : 'None selected'}</dd></div><div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Method</dt><dd className="mb-0 mt-0.5 text-content">Request for quotation</dd></div><div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Lots</dt><dd className="mb-0 mt-0.5 text-content">{lots.length}</dd></div></dl><ol className="mb-0 mt-4 space-y-2 p-0 text-xs"><li className={`flex gap-2 ${lots.length ? 'text-emerald-700' : 'text-muted'}`}><span>{lots.length ? '✓' : '○'}</span><span>Requisitions approved</span></li><li className="flex gap-2 text-emerald-700"><span>✓</span><span>Method assigned: RFQ</span></li><li className={`flex gap-2 ${deadlineReady ? 'text-emerald-700' : 'font-semibold text-[#1888bd]'}`}><span>{deadlineReady ? '✓' : '•'}</span><span>{deadlineReady ? 'RFQ ready to publish' : 'Add closing date and publish'}</span></li><li className="flex gap-2 text-muted"><span>○</span><span>Suppliers submit quotations electronically</span></li><li className="flex gap-2 text-muted"><span>○</span><span>Quotations close at the closing time</span></li></ol></section>
        </aside>
      </div>
    </DashboardPageLayout>
  );
}

function RfpCreationWorkspace({
  records,
  initialIds,
  suppliers,
  suppliersLoading,
  suppliersError,
  rules,
  onBack,
  onViewDrafts,
}: {
  records: RequisitionRecord[];
  initialIds: number[];
  suppliers: ProcurementSupplier[];
  suppliersLoading: boolean;
  suppliersError: string;
  rules: ProcurementRuleRecord[];
  onBack: () => void;
  onViewDrafts: () => void;
}) {
  const [lotIds, setLotIds] = useState(initialIds);
  const [rfpTitle, setRfpTitle] = useState('');
  const [closingAt, setClosingAt] = useState('');
  const [clarificationCloseAt, setClarificationCloseAt] = useState('');
  const [validityDays, setValidityDays] = useState('90');
  const [proposalRule, setProposalRule] = useState<'any' | 'all'>('any');
  const [supplierAssignments, setSupplierAssignments] = useState<Record<number, number[]>>({});
  const [attachmentChoices, setAttachmentChoices] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState('');

  const lots = records.filter((record) => lotIds.includes(record.id));
  const availableLots = records.filter((record) => record.status === 'APPROVED' && /rfp|proposal/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`) && !lotIds.includes(record.id));
  const anchorLot = lots[0];
  const suggestedLot = availableLots.find((record) => anchorLot && (record.category === anchorLot.category || record.department === anchorLot.department)) ?? availableLots[0];
  const displayedTitle = rfpTitle || lots.map((record) => record.title).filter(Boolean).join(' and ');
  const proposedScopeReady = lots.length > 0 && lots.every((record) => Boolean(record.justification?.trim() || record.technical_specifications?.trim() || record.items.length));
  const referenceReady = lots.length > 0 && lots.every((record) => (record.attachments ?? []).some((attachment) => /terms|reference|tor|scope|proposal/i.test(attachment.original_name)) || Boolean(record.technical_specifications?.trim()));
  const closingDate = closingAt ? new Date(closingAt) : null;
  const deadlineReady = Boolean(closingDate && !Number.isNaN(closingDate.getTime()) && closingDate > new Date());
  const clarificationDate = clarificationCloseAt ? new Date(clarificationCloseAt) : null;
  const clarificationReady = Boolean(clarificationDate && !Number.isNaN(clarificationDate.getTime()) && clarificationDate > new Date() && closingDate && clarificationDate < closingDate);
  const minimumForLot = (record: RequisitionRecord) => matchingMethodRule(record, rules, ['rfp'])?.minimum_quotes ?? 3;
  const suppliersReady = lots.length > 0 && lots.every((record) => (supplierAssignments[record.id]?.length ?? 0) >= minimumForLot(record));
  const readiness = [
    [`Approved requisitions linked (${lots.length})`, lots.length > 0 && lots.every((record) => record.status === 'APPROVED')],
    ['Lots compiled with scope', proposedScopeReady],
    ['Terms of reference attached', referenceReady],
    ['Clarification close and proposal validity', clarificationReady && Number(validityDays) > 0],
    ['Every lot has 3+ suppliers', suppliersReady],
    ['Proposing rule chosen', Boolean(proposalRule)],
    ['Closing date and time', deadlineReady],
  ] as const;
  const readyCount = readiness.filter(([, ready]) => ready).length;

  const dateAfterWorkingDays = (days: number, start = new Date()) => {
    const date = new Date(start);
    let remaining = Math.abs(days);
    const direction = days < 0 ? -1 : 1;
    while (remaining > 0) {
      date.setDate(date.getDate() + direction);
      if (date.getDay() !== 0 && date.getDay() !== 6) remaining -= 1;
    }
    date.setHours(17, 0, 0, 0);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T17:00`;
  };
  const suggestClosing = (days: number) => {
    const closing = dateAfterWorkingDays(days);
    setClosingAt(closing);
    setClarificationCloseAt(dateAfterWorkingDays(-3, new Date(closing)));
  };
  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kampala' }).format(date);
  };
  const toggleSupplier = (recordId: number, supplierId: number, checked: boolean) => setSupplierAssignments((current) => {
    const previous = current[recordId] ?? [];
    return { ...current, [recordId]: checked ? [...new Set([...previous, supplierId])] : previous.filter((id) => id !== supplierId) };
  });
  const fillSameSuppliers = () => {
    const selected = [...new Set(Object.values(supplierAssignments).flat())];
    if (!selected.length) {
      setStatus('Choose suppliers for at least one lot before using quick fill.');
      return;
    }
    setSupplierAssignments(Object.fromEntries(lots.map((record) => [record.id, selected])));
    setStatus('The selected suppliers are assigned to every lot.');
  };

  return <DashboardPageLayout
    eyebrow="Sourcing / RFPs / New"
    title="Create request for proposal"
    description="Compile one or more approved requisitions into a single RFP document. Background, scope, deliverables and terms of reference come from the requisitions. Add dates, confirm how proposals are scored, choose suppliers for each lot, and publish."
    controls={<><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">Method: RFP</span><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">{lots.length} requisitions · {lots.length} lots</span><span className="rounded-full border border-line bg-panel px-3 py-2 text-xs font-semibold text-muted">Draft</span><button type="button" onClick={onViewDrafts} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Drafts</button><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Sourcing Overview</button></>}
  >
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(270px,0.78fr)]">
      <div className="min-w-0 space-y-4">
        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfp-lots-heading">
          <h2 id="rfp-lots-heading" className="m-0 flex flex-wrap items-center gap-3 text-base font-bold text-content">Requisitions in this RFP <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">{lots.length ? '✓ Compiled' : 'Select requisitions'}</span></h2>
          <p className="mb-0 mt-2 text-xs leading-5 text-muted">Each approved requisition becomes one lot. Only requisitions assigned the RFP method and without an existing RFP can be added.</p>
          <div className="mt-3 space-y-2">{lots.map((record, index) => <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel px-3 py-3"><div><p className="m-0 text-sm font-bold text-content">{requestCode(record.id)} · {record.title}</p><p className="mb-0 mt-1 text-xs text-muted">{record.department_name || 'Department not recorded'} · {record.items.length} deliverable line{record.items.length === 1 ? '' : 's'}{lots.length > 1 && <span className="ml-2 font-semibold text-[#4b2ac7]">Lot {index + 1}</span>}</p></div><button type="button" onClick={() => setLotIds((current) => current.filter((id) => id !== record.id))} className="text-xs font-semibold text-[#4b2ac7] underline">Remove</button></div>)}{!lots.length && <p className="m-0 rounded-lg bg-surface p-3 text-xs text-muted">No approved RFP requisitions are selected. Add an eligible requisition below.</p>}</div>
          {suggestedLot ? <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line p-3"><div><p className="m-0 text-xs font-semibold text-content">Suggested to combine: {requestCode(suggestedLot.id)} · {suggestedLot.title}</p><p className="mb-0 mt-1 text-[10px] text-muted">{suggestedLot.department_name || 'Approved requisition'} · same RFP method</p></div><button type="button" onClick={() => setLotIds((current) => [...current, suggestedLot.id])} className="rounded-lg bg-[#efeaff] px-4 py-2.5 text-xs font-semibold text-[#4b2ac7] hover:bg-[#e3dbff]">+ Add to this RFP</button></div> : <p className="mb-0 mt-3 text-xs text-muted">No additional approved requisitions with the RFP method are available.</p>}
          <p className="mb-0 mt-3 text-xs text-muted">Requisitions are not priced. Prices come from suppliers’ proposals.</p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfp-document-heading">
          <h2 id="rfp-document-heading" className="m-0 flex items-center gap-2 text-base font-bold text-content">RFP document <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">✓ Compiled from the requisitions</span></h2>
          <label htmlFor="compiled-rfp-title" className="mb-2 mt-4 block text-xs font-semibold text-content">RFP title <span className="text-red-600">*</span></label><input id="compiled-rfp-title" className={inputClassName} maxLength={150} value={displayedTitle} onChange={(event) => setRfpTitle(event.target.value)} placeholder="Enter a proposal title suppliers will see" />
          <p className="mb-0 mt-1 text-xs text-muted">Suggested from the requisitions. Suppliers will see this.</p>
          <div className="mt-4 space-y-4">{lots.map((record, index) => <article key={record.id} className="space-y-3 rounded-lg border border-line p-3"><h3 className="m-0 rounded-lg bg-[#efeaff] px-3 py-2.5 text-xs font-bold text-[#4b2ac7]">Lot {index + 1} · {requestCode(record.id)} {record.title}</h3><div><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Background and objectives</p><p className="mb-0 text-xs leading-5 text-content">{record.justification?.trim() || 'Background and objectives have not been provided on the requisition.'}</p></div><div><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Scope of work</p><p className="mb-0 text-xs leading-5 text-content">{record.technical_specifications?.trim() || record.comments?.trim() || 'Scope of work has not been provided on the requisition.'}</p></div><div><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Key deliverables</p>{record.items.length ? <ul className="mb-0 mt-1 space-y-1 pl-4 text-xs text-content">{record.items.map((item, itemIndex) => <li key={item.id || itemIndex}>{item.item_name || item.custom_name || item.catalogue_item_name || 'Deliverable'}{item.quantity ? ` · ${item.quantity} ${item.unit || ''}` : ''}</li>)}</ul> : <p className="mb-0 text-xs text-muted">No deliverables are linked to this requisition.</p>}</div><div className="grid gap-3 sm:grid-cols-2"><div><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Expected start</p><p className="mb-0 text-xs text-content">{record.required_date || 'Not specified'}</p></div><div><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">Expected duration</p><p className="mb-0 text-xs text-content">Not specified on the requisition</p></div></div></article>)}</div>
          <p className="mb-0 mt-3 text-[10px] text-muted">Edit source requisition wording before converting if the background, scope, deliverables, or dates need correction.</p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfp-terms-heading">
          <h2 id="rfp-terms-heading" className="m-0 flex items-center gap-2 text-base font-bold text-content">Technical specifications and terms of reference <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">Pulled from requisitions</span></h2>
          <p className="mb-0 mt-2 text-xs text-muted">Review each lot’s specifications and choose which files suppliers may receive.</p>
          <div className="mt-3 space-y-4">{lots.map((record, index) => <section key={record.id} aria-label={`Lot ${index + 1} terms of reference`}><h3 className="mb-2 mt-0 text-xs font-bold text-content">Lot {index + 1} · {requestCode(record.id)} {record.title}</h3>{record.technical_specifications?.trim() ? <div className="rounded-lg bg-surface p-3"><p className="m-0 text-[10px] text-muted">Terms of reference / technical specifications</p><p className="mb-0 mt-1 whitespace-pre-wrap text-xs text-content">{record.technical_specifications}</p></div> : <p className="mb-1 text-xs text-muted">No terms of reference text was attached to this requisition.</p>}<div className="mt-2 divide-y divide-line">{(record.attachments ?? []).map((file) => { const key = `${record.id}-${file.id}`; const internal = internalAttachmentName(file.original_name); const checked = attachmentChoices[key] ?? !internal; return <label key={key} className="flex cursor-pointer items-center gap-3 py-2.5 text-xs"><input type="checkbox" className="size-4 accent-[#704cf3]" checked={checked} onChange={(event) => setAttachmentChoices((current) => ({ ...current, [key]: event.target.checked }))} /><span><span className="font-semibold text-content">{file.original_name}</span><span className="text-muted"> · from {requestCode(record.id)}{internal ? ' · internal, not shared by default' : ''}</span></span></label>; })}</div></section>)}</div>
        </section>

        <section className="rounded-xl border border-[#704cf3] bg-panel p-5" aria-labelledby="rfp-dates-heading">
          <h2 id="rfp-dates-heading" className="m-0 flex flex-wrap items-center gap-2 text-base font-bold text-content">Add the RFP dates <span className="rounded-full bg-[#efeaff] px-2.5 py-1 text-[10px] font-semibold text-[#4b2ac7]">{deadlineReady ? 'Ready' : 'To complete'}</span></h2>
          <label htmlFor="rfp-closing-date" className="mb-2 mt-4 block text-xs font-semibold text-content">Proposal closing date and time (EAT) <span className="text-red-600">*</span></label><input id="rfp-closing-date" className={`${inputClassName} max-w-sm`} type="datetime-local" min={localDateTimeMin()} value={closingAt} onChange={(event) => { setClosingAt(event.target.value); if (event.target.value) setClarificationCloseAt(dateAfterWorkingDays(-3, new Date(event.target.value))); }} />
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => suggestClosing(15)} className="rounded-full border border-[#704cf3] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#efeaff]">In 15 working days · {formatDate(workingDayDeadline(15))}</button><button type="button" onClick={() => suggestClosing(20)} className="rounded-full border border-[#704cf3] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#efeaff]">In 20 working days · {formatDate(workingDayDeadline(20))}</button></div>
          {!deadlineReady && <p className="mb-0 mt-2 text-[10px] font-semibold text-amber-700">Required before you can publish.</p>}<p className="mb-0 mt-2 text-xs text-muted">Proposals submitted after this time are blocked automatically. The system clock (EAT) decides, not the supplier’s device.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2"><div><label htmlFor="rfp-clarification-close" className="mb-2 block text-xs font-semibold text-content">Clarification questions close <span className="text-red-600">*</span></label><input id="rfp-clarification-close" className={inputClassName} type="datetime-local" max={closingAt || undefined} value={clarificationCloseAt} onChange={(event) => setClarificationCloseAt(event.target.value)} /><p className="mb-0 mt-1 text-[10px] text-muted">Suggested three working days before closing. You can change it.</p>{clarificationCloseAt && !clarificationReady && <p className="mb-0 mt-1 text-[10px] font-semibold text-amber-700">Choose a future clarification deadline before the proposal closing time.</p>}</div><div><label htmlFor="rfp-validity-days" className="mb-2 block text-xs font-semibold text-content">Proposal valid for (days) <span className="text-red-600">*</span></label><input id="rfp-validity-days" className={inputClassName} type="number" min="1" value={validityDays} onChange={(event) => setValidityDays(event.target.value)} /><p className="mb-0 mt-1 text-[10px] text-muted">Default from procurement rules.</p></div></div>
        </section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfp-proposal-rule-heading"><h2 id="rfp-proposal-rule-heading" className="m-0 text-base font-bold text-content">How suppliers propose</h2><fieldset className="mt-3 border-0 p-0"><legend className="mb-2 text-xs font-semibold text-content">Suppliers may propose</legend><div className="grid gap-2 sm:grid-cols-2"><label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${proposalRule === 'any' ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="rfp-lot-proposal-rule" className="mt-0.5 accent-[#704cf3]" checked={proposalRule === 'any'} onChange={() => setProposalRule('any')} /><span><strong className="block text-xs text-content">For any lots they choose</strong><span className="mt-1 block text-[10px] text-muted">A supplier can propose for one lot or several.</span></span></label><label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${proposalRule === 'all' ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="rfp-lot-proposal-rule" className="mt-0.5 accent-[#704cf3]" checked={proposalRule === 'all'} onChange={() => setProposalRule('all')} /><span><strong className="block text-xs text-content">For all lots together</strong><span className="mt-1 block text-[10px] text-muted">A supplier must propose for every lot they are invited to.</span></span></label></div></fieldset></section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfp-suppliers-heading"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="rfp-suppliers-heading" className="m-0 flex items-center gap-2 text-base font-bold text-content">Suppliers <span className="rounded-full bg-[#efeaff] px-2.5 py-1 text-[10px] font-semibold text-[#4b2ac7]">Suggested for you</span></h2><p className="mb-0 mt-2 text-xs text-muted">Choose suppliers for each lot. Each supplier receives one invitation and only sees the lots they are invited to.</p></div><button type="button" onClick={fillSameSuppliers} className="rounded-full border border-[#704cf3] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#efeaff]">Same suppliers for every lot</button></div>{suppliersLoading && <p className="mb-0 mt-3 text-xs text-muted" role="status">Loading active suppliers…</p>}{suppliersError && <p className="mb-0 mt-3 text-xs text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>}{!suppliersLoading && !suppliersError && <div className="mt-3 overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[560px] border-collapse text-left text-xs"><thead className="bg-table text-[10px] uppercase tracking-wide text-muted"><tr><th className="px-3 py-2.5">Supplier</th>{lots.map((record, index) => <th key={record.id} className="px-3 py-2.5 text-center">Lot {index + 1} · {record.title}</th>)}</tr></thead><tbody className="divide-y divide-line">{suppliers.map((supplier) => <tr key={supplier.id}><td className="px-3 py-2.5"><span className="block font-semibold text-content">{supplier.name}</span><span className="block text-[10px] text-muted">{supplier.email}</span></td>{lots.map((record) => <td key={record.id} className="px-3 py-2.5 text-center"><input type="checkbox" className="size-4 accent-[#704cf3]" aria-label={`Invite ${supplier.name} to ${requestCode(record.id)}`} checked={(supplierAssignments[record.id] ?? []).includes(supplier.id)} onChange={(event) => toggleSupplier(record.id, supplier.id, event.target.checked)} /></td>)}</tr>)}{!suppliers.length && <tr><td colSpan={lots.length + 1} className="px-3 py-8 text-center text-xs text-muted">No active suppliers are available.</td></tr>}</tbody></table></div>}<p className="mb-0 mt-2 text-[10px] text-muted">Minimum per lot: {lots.length && lots.every((record) => minimumForLot(record) === minimumForLot(lots[0])) ? minimumForLot(lots[0]) : 'based on the RFP rule for each requisition'} supplier(s).</p></section>
        {status && <p className="mb-0 rounded-lg bg-amber-50 p-3 text-xs text-amber-800" role="status" aria-live="polite">{status}</p>}
        <div className="flex justify-end gap-3"><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Cancel</button><button type="button" disabled={readyCount < 7 || !displayedTitle.trim()} onClick={() => setStatus('RFP publishing and supplier invitations are not connected to the backend yet. No RFP was published.')} className="rounded-lg bg-[#704cf3] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#5d3de0] disabled:cursor-not-allowed disabled:opacity-45">Publish RFP</button></div>
      </div>
      <aside className="space-y-4 xl:sticky xl:top-5"><section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfp-readiness-heading"><div className="flex items-center justify-between"><h2 id="rfp-readiness-heading" className="m-0 text-base font-bold text-content">Readiness</h2><span className="text-xs font-semibold text-muted">{readyCount}/7</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#704cf3]" style={{ width: `${readyCount / 7 * 100}%` }} /></div><ul className="mb-0 mt-4 space-y-2.5 p-0 text-xs">{readiness.map(([label, ready]) => <li key={label} className={`flex items-start gap-2 ${ready ? 'text-emerald-700' : 'text-amber-700'}`}><span>{ready ? '✓' : '○'}</span><span>{label}</span></li>)}</ul></section><section className="rounded-xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold text-content">What suppliers receive</h2><ul className="mb-0 mt-3 space-y-2 pl-4 text-xs leading-5 text-muted"><li>One RFP document with its own number.</li><li>Only invited lots, including their scope and terms of reference.</li><li>One invitation per supplier, even if invited to both lots.</li><li>A countdown to the closing time; proposals are blocked after it.</li></ul></section><section className="rounded-xl border border-line bg-panel p-5"><h2 className="m-0 text-sm font-bold text-content">Workflow</h2><dl className="mb-0 mt-3 space-y-2 text-xs"><div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Requisitions</dt><dd className="mb-0 mt-0.5 text-content">{lots.length ? lots.map((record) => requestCode(record.id)).join(', ') : 'None selected'}</dd></div><div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Method</dt><dd className="mb-0 mt-0.5 text-content">Request for proposal</dd></div><div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Lots</dt><dd className="mb-0 mt-0.5 text-content">{lots.length}</dd></div></dl><ol className="mb-0 mt-4 space-y-2 p-0 text-xs"><li className={lots.length ? 'text-emerald-700' : 'text-muted'}>✓ Requisitions approved</li><li className="text-emerald-700">✓ Method assigned: RFP</li><li className={deadlineReady ? 'text-emerald-700' : 'font-semibold text-[#1888bd]'}>{deadlineReady ? '✓ RFP ready to publish' : '• Add dates and publish'}</li><li className="text-muted">○ Suppliers submit proposals electronically</li><li className="text-muted">○ Proposals close at the closing time</li></ol></section></aside>
    </div>
  </DashboardPageLayout>;
}

function SingleSourceWorkspace({
  records,
  rules,
  suppliers,
  suppliersLoading,
  suppliersError,
  rulesLoading,
  rulesError,
  initialDraft,
  onBack,
  onViewDrafts,
}: {
  records: RequisitionRecord[];
  rules: ProcurementRuleRecord[];
  suppliers: ProcurementSupplier[];
  suppliersLoading: boolean;
  suppliersError: string;
  rulesLoading: boolean;
  rulesError: string;
  initialDraft?: RequisitionRecord;
  onBack: () => void;
  onViewDrafts: () => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>(initialDraft ? [initialDraft.id] : []);
  const [supplierId, setSupplierId] = useState(String(suppliers.find((item) => item.name === initialDraft?.proposed_supplier)?.id ?? ''));
  const [reason, setReason] = useState(initialDraft?.single_source_reason_category ?? '');
  const [supplierJustification, setSupplierJustification] = useState(initialDraft?.single_source_justification ?? '');
  const [alternativesChecked, setAlternativesChecked] = useState('');
  const [openTenderReason, setOpenTenderReason] = useState('');
  const [amount, setAmount] = useState(initialDraft?.estimated_procurement_amount == null ? '' : String(initialDraft.estimated_procurement_amount));
  const [priceCheck, setPriceCheck] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const [contractMonths, setContractMonths] = useState('12');
  const [priceEvidence, setPriceEvidence] = useState<File | null>(null);
  const [includedDocumentKeys, setIncludedDocumentKeys] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedRecords = records.filter((record) => selectedIds.includes(record.id));
  const selectedSupplier = suppliers.find((entry) => String(entry.id) === supplierId);
  const availableRecords = records.filter((record) => record.status === 'APPROVED'
    && matchingSingleSourceRule(record, rules)
    && !['PENDING_APPROVAL', 'APPROVED'].includes(record.sourcing_status ?? '')
    && !selectedIds.includes(record.id));
  const sameSupplierSuggestion = availableRecords.find((record) => selectedRecords.length > 0
    && (record.category === selectedRecords[0].category || record.department === selectedRecords[0].department));
  const reasonChoices = [
    { value: 'only_suitable_supplier', label: 'Only one source', detail: 'Proprietary system or sole authorised provider' },
    { value: 'urgent_need', label: 'Emergency', detail: 'Urgent need that cannot wait for competition' },
    { value: 'compatibility', label: 'Standardisation', detail: 'Must match existing equipment or systems' },
    { value: 'other', label: 'Follow-on work', detail: 'Extends work the supplier already did' },
  ];
  const selectedHasEvidence = selectedRecords.some((record) => Boolean(record.single_source_evidence_url)
    || (record.attachments ?? []).some((file) => (includedDocumentKeys[`${record.id}-${file.id}`] ?? true) && /sole|authori[sz]ation|manufacturer/i.test(file.original_name)));
  const priceEvidenceReady = Boolean(priceEvidence || (selectedRecords.length > 0 && selectedRecords.every((record) => record.single_source_evidence_url)));
  const futureNeededBy = Boolean(neededBy && new Date(`${neededBy}T23:59:59`) > new Date());
  const readiness = [
    ['Requisition linked', selectedRecords.length > 0],
    ['Scope and items pulled', selectedRecords.length > 0 && selectedRecords.every((record) => record.items.length > 0 && Boolean(record.technical_specifications?.trim() || record.justification?.trim()))],
    ['Supplier selected, active', Boolean(selectedSupplier && selectedSupplier.status === 'ACTIVE')],
    ['Reason chosen', Boolean(reason)],
    ['Justification written', supplierJustification.trim().length >= 20 && alternativesChecked.trim().length >= 10 && openTenderReason.trim().length >= 10],
    ['Price and how checked', Number(amount) > 0 && priceCheck.trim().length >= 10 && priceEvidenceReady],
    ['Needed-by date', futureNeededBy],
    ['Sole-authorisation letter', reason !== 'only_suitable_supplier' || selectedHasEvidence],
  ] as const;
  const readyCount = readiness.filter(([, ready]) => ready).length;
  const handleEvidenceFile = (file?: File) => {
    setPriceEvidence(null);
    if (!file) return;
    if (!allowedDocumentExtensions.test(file.name) || (file.type !== '' && !allowedDocumentTypes.includes(file.type))) {
      setErrors((current) => ({ ...current, evidence: 'Choose a PDF, JPG, JPEG, or PNG file.' }));
      return;
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      setErrors((current) => ({ ...current, evidence: 'The file must be 10 MB or smaller.' }));
      return;
    }
    setPriceEvidence(file);
    setErrors((current) => { const { evidence: _ignored, ...rest } = current; return rest; });
  };

  const addRecord = (record: RequisitionRecord) => {
    if (selectedIds.includes(record.id)) return;
    if (record.status !== 'APPROVED') {
      setErrors((current) => ({ ...current, requisition: `${requestCode(record.id)} must be approved first.` }));
      return;
    }
    if (!matchingSingleSourceRule(record, rules)) {
      setErrors((current) => ({ ...current, requisition: `No active single-source rule matches ${requestCode(record.id)}.` }));
      return;
    }
    if (['PENDING_APPROVAL', 'APPROVED'].includes(record.sourcing_status ?? '')) {
      setErrors((current) => ({ ...current, requisition: `${requestCode(record.id)} already has a submitted sourcing decision.` }));
      return;
    }
    setSelectedIds((current) => [...current, record.id]);
    setErrors((current) => { const { requisition: _ignored, ...rest } = current; return rest; });
    setStatus('');
  };
  const lookupRequisition = async (record?: RequisitionRecord) => {
    setStatus('');
    if (record) {
      addRecord(record);
      return;
    }
    const id = requisitionId(search);
    if (!id) {
      setErrors((current) => ({ ...current, requisition: 'Enter a requisition reference such as REQ-2471.' }));
      return;
    }
    setBusy(true);
    try {
      const found = await requisitionsApi.getVisible(id);
      addRecord(found);
      if (found.status === 'APPROVED' && matchingSingleSourceRule(found, rules)) setSearch('');
    } catch (error) {
      setErrors((current) => ({ ...current, requisition: error instanceof Error ? error.message : 'The requisition could not be loaded.' }));
    } finally {
      setBusy(false);
    }
  };
  const validate = (complete: boolean) => {
    const next: Record<string, string> = {};
    if (!selectedRecords.length) next.requisition = 'Link an approved requisition.';
    if (complete && !supplierId) next.supplier = 'Choose an active supplier from the registry.';
    if (complete && !reason) next.reason = 'Choose the reason for single-source procurement.';
    if (complete && supplierJustification.trim().length < 20) next.justification = 'Explain why this supplier is the only suitable one.';
    if (complete && alternativesChecked.trim().length < 10) next.alternatives = 'Describe the checks made for alternatives.';
    if (complete && openTenderReason.trim().length < 10) next.openTender = 'Explain why open tender is not suitable.';
    if (complete && (!Number(amount) || Number(amount) <= 0)) next.amount = 'Enter the supplier’s quoted price.';
    if (complete && priceCheck.trim().length < 10) next.priceCheck = 'Describe how the price was checked.';
    if (complete && !futureNeededBy) next.neededBy = 'Choose a future needed-by date.';
    if (complete && (!Number(contractMonths) || Number(contractMonths) <= 0)) next.contract = 'Enter the contract period.';
    if (complete && !priceEvidenceReady) next.evidence = 'Attach price-check or supporting evidence before submission.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const persistedJustification = [
    `Why this supplier is suitable: ${supplierJustification.trim()}`,
    `Checks for alternatives: ${alternativesChecked.trim()}`,
    `Why open tender is not suitable: ${openTenderReason.trim()}`,
    `Price check: ${priceCheck.trim()}`,
    `Needed by: ${neededBy || 'Not set'}`,
    `Contract period: ${contractMonths || 'Not set'} months`,
    `Supporting documents included: ${selectedRecords.flatMap((record) => (record.attachments ?? []).filter((file) => includedDocumentKeys[`${record.id}-${file.id}`] ?? true).map((file) => file.original_name)).join(', ') || 'None'}`,
  ].join('\n\n');
  const saveRecords = async (complete: boolean) => {
    if (!validate(complete)) return false;
    if (rulesLoading || rulesError) {
      setStatus(rulesLoading ? 'Procurement rules are still loading.' : `Procurement rules are unavailable: ${rulesError}`);
      return false;
    }
    const resolvedSupplier = selectedSupplier?.name ?? '';
    try {
      for (const record of selectedRecords) {
        const rule = matchingSingleSourceRule(record, rules);
        if (!rule) throw new Error(`No active single-source rule matches ${requestCode(record.id)}.`);
        await requisitionsApi.saveProcurementMethod(record.id, {
          procurementRuleId: rule.id,
          proposedSupplier: resolvedSupplier,
          estimatedAmount: amount,
          reasonCategory: reason,
          justification: persistedJustification,
          evidence: priceEvidence,
        });
      }
      return true;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The single-source details could not be saved.');
      return false;
    }
  };
  const saveDraft = async () => {
    setBusy(true);
    try {
      if (await saveRecords(false)) setStatus(`Draft details saved for ${selectedRecords.map((record) => requestCode(record.id)).join(', ')}.`);
    } finally {
      setBusy(false);
    }
  };
  const submitForApproval = async () => {
    setStatus('');
    setBusy(true);
    try {
      if (!(await saveRecords(true))) return;
      const submitted: number[] = [];
      for (const record of selectedRecords) {
        await requisitionsApi.submitProcurementMethod(record.id);
        submitted.push(record.id);
      }
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }));
      setStatus(`${submitted.map((id) => requestCode(id)).join(', ')} sent to the configured approval route.`);
    } catch (error) {
      setStatus(`${error instanceof Error ? error.message : 'Submission failed.'} Some earlier requisitions may already have been sent; check the sourcing queue.`);
    } finally {
      setBusy(false);
    }
  };

  return <DashboardPageLayout eyebrow="Sourcing / Single-source / New" title="Record single-source justification" description="The requisition’s title, scope, and items are filled in for you. Record the supplier, justification, price, and dates, then send for approval." controls={<><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">Method: Single-source</span><span className="rounded-full border border-line bg-panel px-3 py-2 text-xs font-semibold text-muted">Draft</span><button type="button" onClick={onViewDrafts} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Drafts</button><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Change route</button></>}>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(250px,0.72fr)]">
      <div className="min-w-0 space-y-4">
        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="ss-requisitions-heading"><h2 id="ss-requisitions-heading" className="m-0 flex flex-wrap items-center gap-2 text-sm font-bold text-content">From the requisition <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">✓ Filled in automatically</span></h2>
          {selectedRecords.map((record) => <article key={record.id} className="mt-3 rounded-lg border border-line p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="m-0 text-xs font-bold text-content">{requestCode(record.id)} · {record.title}</p><p className="mb-0 mt-1 text-[10px] text-muted">{record.department_name || record.campus || record.category || 'Department not recorded'} · Owner: {record.requester_name || 'Not recorded'}</p></div><button type="button" onClick={() => setSelectedIds((current) => current.filter((id) => id !== record.id))} className="text-[10px] font-semibold text-[#4b2ac7] underline">Remove</button></div>
            <p className="mb-0 mt-3 text-[10px] leading-4 text-muted">Scope: {record.technical_specifications || record.justification || record.comments || 'No scope description was provided.'}</p>
            <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[360px] border-collapse text-left text-[10px]"><thead className="bg-table text-muted"><tr><th className="px-2 py-2">Item</th><th className="px-2 py-2">Qty</th><th className="px-2 py-2">Unit</th></tr></thead><tbody>{record.items.map((item, index) => <tr key={item.id || index} className="border-t border-line"><td className="px-2 py-2 text-content">{item.item_name || item.custom_name || item.catalogue_item_name || 'Item'}</td><td className="px-2 py-2 text-content">{item.quantity}</td><td className="px-2 py-2 text-content">{item.unit || 'Each'}</td></tr>)}{!record.items.length && <tr><td colSpan={3} className="px-2 py-3 text-muted">No items are linked.</td></tr>}</tbody></table></div>
            {(record.attachments ?? []).map((file) => <div key={file.id} className="mt-2 flex items-center gap-2 border-t border-line pt-2 text-[10px]"><span className="text-[#704cf3]">✓</span><strong className="text-content">{file.original_name}</strong><span className="text-muted">· attached to {requestCode(record.id)}</span></div>)}
          </article>)}
          <div className="mt-3 rounded-lg border border-dashed border-line p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="m-0 text-xs font-semibold text-content">Same supplier for another requisition?</p><p className="mb-0 mt-1 text-[10px] text-muted">Add it here so one justification covers the selected requisitions.</p></div>{sameSupplierSuggestion && <button type="button" onClick={() => addRecord(sameSupplierSuggestion)} className="rounded-lg bg-[#efeaff] px-3 py-2 text-[10px] font-semibold text-[#4b2ac7] hover:bg-[#e3dbff]">+ Add requisition</button>}</div>
            <div className="mt-3 flex gap-2"><input className={inputClassName} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Enter approved requisition reference" aria-label="Requisition reference" /><button type="button" disabled={busy || rulesLoading || Boolean(rulesError)} onClick={() => void lookupRequisition()} className="shrink-0 rounded-lg bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7] disabled:opacity-50">{busy ? 'Loading…' : 'Look up'}</button></div>{errors.requisition && <p className="mb-0 mt-1 text-[10px] text-red-600" role="alert">{errors.requisition}</p>}
          </div>
          <p className="mb-0 mt-2 text-[10px] text-muted">The requisition is not priced. The supplier’s price is recorded below.</p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="ss-supplier-heading"><h2 id="ss-supplier-heading" className="m-0 text-sm font-bold text-content">Proposed supplier</h2><label htmlFor="ss-supplier" className="mb-2 mt-3 block text-xs font-semibold text-content">Supplier <span className="text-red-600">*</span></label><select id="ss-supplier" className={inputClassName} value={supplierId} onChange={(event) => setSupplierId(event.target.value)}><option value="">Select an active supplier</option>{suppliers.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select>{suppliersLoading && <p className="mb-0 mt-2 text-[10px] text-muted">Loading supplier registry…</p>}{suppliersError && <p className="mb-0 mt-2 text-[10px] text-red-600" role="alert">{suppliersError}</p>}{selectedSupplier && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3 text-[10px]"><strong className="text-content">{selectedSupplier.name}</strong><span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">Active</span><span className="text-muted">· {selectedSupplier.email}</span></div>}<p className="mb-0 mt-2 text-[10px] text-muted">Only suppliers in the active registry can be selected.</p>{errors.supplier && <p className="mb-0 mt-1 text-[10px] text-red-600" role="alert">{errors.supplier}</p>}</section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="ss-reason-heading"><h2 id="ss-reason-heading" className="m-0 text-sm font-bold text-content">Reason for single-source <span className="text-red-600">*</span></h2><p className="mb-0 mt-1 text-[10px] text-muted">Pick the one that applies. Evidence is required for each.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{reasonChoices.map((choice) => <label key={choice.value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 ${reason === choice.value ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="ss-reason" className="mt-0.5 accent-[#704cf3]" checked={reason === choice.value} onChange={() => setReason(choice.value)} /><span><strong className="block text-[10px] font-bold text-content">{choice.label}</strong><span className="mt-1 block text-[9px] leading-4 text-muted">{choice.detail}</span></span></label>)}</div>{reason && <p className="mb-0 mt-2 text-[10px] text-muted">Evidence needed: {reason === 'only_suitable_supplier' ? 'manufacturer or sole-authorisation letter.' : reason === 'urgent_need' ? 'emergency timing and impact evidence.' : reason === 'compatibility' ? 'compatibility or standardisation evidence.' : 'evidence supporting continuation of the existing work.'}</p>}{errors.reason && <p className="mb-0 mt-1 text-[10px] text-red-600" role="alert">{errors.reason}</p>}</section>

        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="ss-justification-heading"><h2 id="ss-justification-heading" className="m-0 text-sm font-bold text-content">Justification <span className="text-red-600">*</span></h2><div className="mt-3 space-y-3"><div><label htmlFor="ss-why-supplier" className="mb-1 block text-[10px] font-semibold text-content">Why is this supplier the only suitable one?</label><textarea id="ss-why-supplier" className={`${inputClassName} min-h-20 resize-y`} value={supplierJustification} onChange={(event) => setSupplierJustification(event.target.value)} placeholder="Explain in a few sentences" /></div><div><label htmlFor="ss-alternatives" className="mb-1 block text-[10px] font-semibold text-content">What was done to confirm no alternatives exist?</label><textarea id="ss-alternatives" className={`${inputClassName} min-h-20 resize-y`} value={alternativesChecked} onChange={(event) => setAlternativesChecked(event.target.value)} placeholder="Market checks, other suppliers contacted" /></div><div><label htmlFor="ss-open-tender" className="mb-1 block text-[10px] font-semibold text-content">Why can this not go to open tender?</label><textarea id="ss-open-tender" className={`${inputClassName} min-h-20 resize-y`} value={openTenderReason} onChange={(event) => setOpenTenderReason(event.target.value)} placeholder="Cost, risk or timing impact" /></div></div>{(errors.justification || errors.alternatives || errors.openTender) && <p className="mb-0 mt-2 text-[10px] text-red-600">{errors.justification || errors.alternatives || errors.openTender}</p>}</section>

        <section className="rounded-xl border border-[#704cf3] bg-panel p-4" aria-labelledby="ss-price-dates-heading"><h2 id="ss-price-dates-heading" className="m-0 flex flex-wrap items-center gap-2 text-sm font-bold text-content">Price and dates <span className="rounded-full bg-[#efeaff] px-2.5 py-1 text-[10px] font-semibold text-[#4b2ac7]">{readiness[5][1] && readiness[6][1] ? 'Ready' : 'To complete'}</span></h2><div className="mt-3 grid gap-3 sm:grid-cols-2"><div><label htmlFor="ss-amount" className="mb-1 block text-[10px] font-semibold text-content">Price quoted by the supplier (UGX) <span className="text-red-600">*</span></label><input id="ss-amount" className={inputClassName} type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount" />{errors.amount && <p className="mb-0 mt-1 text-[10px] text-red-600">{errors.amount}</p>}</div><div><label htmlFor="ss-price-check" className="mb-1 block text-[10px] font-semibold text-content">How was the price checked? <span className="text-red-600">*</span></label><input id="ss-price-check" className={inputClassName} value={priceCheck} onChange={(event) => setPriceCheck(event.target.value)} placeholder="e.g. compared with last contract" />{errors.priceCheck && <p className="mb-0 mt-1 text-[10px] text-red-600">{errors.priceCheck}</p>}</div><div><label htmlFor="ss-needed-by" className="mb-1 block text-[10px] font-semibold text-content">Needed by <span className="text-red-600">*</span></label><input id="ss-needed-by" className={inputClassName} type="date" value={neededBy} onChange={(event) => setNeededBy(event.target.value)} />{errors.neededBy && <p className="mb-0 mt-1 text-[10px] text-red-600">{errors.neededBy}</p>}</div><div><label htmlFor="ss-contract-months" className="mb-1 block text-[10px] font-semibold text-content">Contract period (months) <span className="text-red-600">*</span></label><input id="ss-contract-months" className={inputClassName} type="number" min="1" value={contractMonths} onChange={(event) => setContractMonths(event.target.value)} /><p className="mb-0 mt-1 text-[9px] text-muted">Suggested from the requisition.</p></div></div></section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="ss-supporting-documents-heading"><h2 id="ss-supporting-documents-heading" className="m-0 text-sm font-bold text-content">Supporting documents</h2><div className="mt-2 divide-y divide-line">{selectedRecords.flatMap((record) => (record.attachments ?? []).map((file) => { const key = `${record.id}-${file.id}`; const included = includedDocumentKeys[key] ?? true; return <label key={key} className="flex cursor-pointer items-center gap-2 py-2 text-[10px]"><input type="checkbox" className="size-4 accent-[#704cf3]" checked={included} onChange={(event) => setIncludedDocumentKeys((current) => ({ ...current, [key]: event.target.checked }))} /><strong className="text-content">{file.original_name}</strong><span className="text-muted">· attached</span></label>; }))}{!selectedRecords.some((record) => record.attachments?.length) && <p className="mb-0 py-2 text-[10px] text-muted">No supporting documents are attached to the selected requisitions yet.</p>}
            <div className="flex items-center gap-2 py-2 text-[10px]"><input type="checkbox" className="size-4 accent-[#704cf3]" checked={priceEvidenceReady} onChange={(event) => { if (!event.target.checked) setPriceEvidence(null); }} disabled={selectedRecords.length > 0 && selectedRecords.every((record) => Boolean(record.single_source_evidence_url))} /><strong className="text-content">Evidence of price check</strong>{priceEvidenceReady ? <span className="text-muted">· {priceEvidence?.name || 'attached'}</span> : <><span className="text-amber-700">· missing ·</span><label htmlFor="ss-price-evidence" className="cursor-pointer font-semibold text-[#4b2ac7] underline">Upload<input id="ss-price-evidence" className="sr-only" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => handleEvidenceFile(event.target.files?.[0])} /></label></>}</div>
          </div>{errors.evidence && <p className="mb-0 mt-1 text-[10px] text-red-600">{errors.evidence}</p>}</section>

        {status && <p className="mb-0 rounded-lg bg-surface p-3 text-xs text-content" role="status" aria-live="polite">{status}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted"><strong className="text-amber-700">{8 - readyCount} items left:</strong> {readiness.filter(([, ready]) => !ready).map(([label]) => label.toLowerCase()).join(', ') || 'Ready to continue.'}</p><div className="flex gap-2"><button type="button" onClick={onBack} className="rounded-lg border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-content hover:bg-surface">Cancel</button><button type="button" disabled={busy || !selectedRecords.length || rulesLoading || Boolean(rulesError)} onClick={() => void saveDraft()} className="rounded-lg border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-content hover:bg-surface disabled:opacity-50">Save draft</button><button type="button" disabled={busy || readyCount < 8 || rulesLoading || Boolean(rulesError)} onClick={() => void submitForApproval()} className="rounded-lg bg-[#704cf3] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#5d3de0] disabled:cursor-not-allowed disabled:opacity-45">{busy ? 'Saving…' : 'Continue to approval'}</button></div></div>
      </div>
      <aside className="space-y-3 xl:sticky xl:top-5"><section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="ss-readiness-heading"><div className="flex items-center justify-between"><h2 id="ss-readiness-heading" className="m-0 text-sm font-bold text-content">Readiness</h2><span className="text-[10px] font-semibold text-muted">{readyCount}/8</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#704cf3]" style={{ width: `${readyCount / 8 * 100}%` }} /></div><ul className="mb-0 mt-3 space-y-2 p-0 text-[10px]">{readiness.map(([label, ready]) => <li key={label} className={`flex gap-2 ${ready ? 'text-emerald-700' : 'text-amber-700'}`}><span>{ready ? '✓' : '○'}</span><span>{label}</span></li>)}</ul></section><section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-xs font-bold text-content">Split-purchase check</h2><p className="mb-0 mt-1 text-[10px] leading-4 text-muted">Check for related purchases in the same category over the last 90 days before submitting.</p></section><section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-xs font-bold text-content">Approval</h2><p className="mb-0 mt-1 text-[10px] leading-4 text-muted">This justification goes to the configured Head of Procurement approval route. After approval, a purchase order can be raised directly.</p></section><section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-xs font-bold text-content">Workflow</h2><ol className="mb-0 mt-3 space-y-2 p-0 text-[10px]"><li className={selectedRecords.length ? 'text-emerald-700' : 'text-muted'}>✓ Requisition approved</li><li className="text-emerald-700">✓ Method assigned: single-source</li><li className="font-semibold text-[#704cf3]">• Record justification</li><li className="text-muted">○ Head of Procurement approves</li><li className="text-muted">○ Purchase order raised</li></ol></section></aside>
    </div>
  </DashboardPageLayout>;
}

export function SingleSourceProcurementPage({
  navigate,
  initialDraftId = null,
  onInitialDraftBack,
  onViewDrafts,
}: {
  navigate: Navigate;
  initialDraftId?: number | null;
  onInitialDraftBack?: () => void;
  onViewDrafts: (route: SourcingDraftRoute) => void;
}) {
  const [pageView, setPageView] = useState<'overview' | 'route-select' | 'form' | 'multiple-rfq' | 'rfq-create' | 'rfp-create' | 'single-source-create' | 'restricted-tender-create' | 'open-tender-create'>('overview');
  const [rfqBuilderInitialIds, setRfqBuilderInitialIds] = useState<number[]>([]);
  const [routeChoice, setRouteChoice] = useState('');
  const [overviewRecords, setOverviewRecords] = useState<RequisitionRecord[]>([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');
  const [overviewSearch, setOverviewSearch] = useState('');
  const [batchSearch, setBatchSearch] = useState('');
  const [batchDepartment, setBatchDepartment] = useState('All departments');
  const [multipleRfqStep, setMultipleRfqStep] = useState<1 | 2 | 3>(1);
  const [batchClosingAt, setBatchClosingAt] = useState('');
  const [batchDeliveryLocation, setBatchDeliveryLocation] = useState('');
  const [batchDeliveryDays, setBatchDeliveryDays] = useState('14');
  const [batchQuotationValidityDays, setBatchQuotationValidityDays] = useState('30');
  const [batchPaymentTerms, setBatchPaymentTerms] = useState('30 days after delivery and invoice');
  const [batchSupplierMode, setBatchSupplierMode] = useState<'same' | 'per-rfq'>('same');
  const [batchSupplierIds, setBatchSupplierIds] = useState<number[]>([]);
  const [batchSupplierSearch, setBatchSupplierSearch] = useState('');
  const [batchRfqTitles, setBatchRfqTitles] = useState<Record<number, string>>({});
  const [batchRfqOverrides, setBatchRfqOverrides] = useState<Record<number, BatchRfqOverride>>({});
  const [editingBatchRfqId, setEditingBatchRfqId] = useState<number | null>(null);
  const [overviewTab, setOverviewTab] = useState('Sourcing Pipeline');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [rfqBatchMode, setRfqBatchMode] = useState<'single' | 'multiple' | null>(null);
  const [selectedRfqIds, setSelectedRfqIds] = useState<number[]>([]);
  const [selectedConversionIds, setSelectedConversionIds] = useState<number[]>([]);
  const [rfqReviewOpen, setRfqReviewOpen] = useState(false);
  const [sourcingRoute, setSourcingRoute] = useState(initialDraftId == null ? 'open_tender' : 'single_source');
  const [rules, setRules] = useState<ProcurementRuleRecord[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [rulesError, setRulesError] = useState('');
  const [requisition, setRequisition] = useState('');
  const [linkedRequisition, setLinkedRequisition] = useState<RequisitionRecord | null>(null);
  const [supplier, setSupplier] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [justification, setJustification] = useState('');
  const [document, setDocument] = useState<File | null>(null);
  const [documentError, setDocumentError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [suppliersError, setSuppliersError] = useState('');
  const [solicitationType, setSolicitationType] = useState<'RFQ' | 'RFP'>('RFQ');
  const [rfqTitle, setRfqTitle] = useState('');
  const [rfqDescription, setRfqDescription] = useState('');
  const [rfqSpecifications, setRfqSpecifications] = useState('');
  const [rfqItems, setRfqItems] = useState<RfqQuoteItem[]>([]);
  const [rfqDeliveryLocation, setRfqDeliveryLocation] = useState('');
  const [rfqDeliveryDays, setRfqDeliveryDays] = useState('14');
  const [rfqQuotationValidityDays, setRfqQuotationValidityDays] = useState('30');
  const [rfqPaymentTerms, setRfqPaymentTerms] = useState('30 days after delivery and invoice');
  const [rfqAttachments, setRfqAttachments] = useState<File[]>([]);
  const [rfqAttachmentError, setRfqAttachmentError] = useState('');
  const [rfqPreviewReady, setRfqPreviewReady] = useState(false);
  const [tenderTitle, setTenderTitle] = useState('');
  const [tenderDescription, setTenderDescription] = useState('');
  const [tenderCriteria, setTenderCriteria] = useState('');
  const [tenderDocument, setTenderDocument] = useState<File | null>(null);
  const [tenderPreviewReady, setTenderPreviewReady] = useState(false);
  const [closingAt, setClosingAt] = useState('');
  const [selectedSuppliers, setSelectedSuppliers] = useState<number[]>([]);
  const [rfqSupplierSearch, setRfqSupplierSearch] = useState('');
  const publishedSolicitationType = solicitationType;

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi.listAll(controller.signal)
      .then(setOverviewRecords)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setOverviewError(reason instanceof Error ? reason.message : 'Sourcing records could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setOverviewLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void procurementRulesApi.listActive(controller.signal)
      .then((records) => setRules(records.filter((rule) => rule.is_active)))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setRulesError(error instanceof Error ? error.message : 'Procurement rules could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRulesLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (sourcingRoute !== 'rfq_rfp' && sourcingRoute !== 'rfp' && sourcingRoute !== 'restricted_tender' && sourcingRoute !== 'single_source') return;
    const controller = new AbortController();
    setSuppliersLoading(true);
    setSuppliersError('');
    void suppliersApi.listActive(controller.signal)
      .then((records) => setSuppliers(records.filter((supplier) => supplier.status === 'ACTIVE')))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSuppliersError(error instanceof Error ? error.message : 'The supplier list could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSuppliersLoading(false);
      });
    return () => controller.abort();
  }, [sourcingRoute]);

  const handleDocumentChange = (file?: File) => {
    setDocument(file ?? null);
    setDocumentError('');
    setStatus('');
    if (!file) return;

    if (
      !allowedDocumentExtensions.test(file.name) ||
      (file.type !== '' && !allowedDocumentTypes.includes(file.type))
    ) {
      setDocument(null);
      setDocumentError('Choose a PDF, JPG, JPEG, or PNG file.');
    } else if (file.size > MAX_DOCUMENT_SIZE) {
      setDocument(null);
      setDocumentError('The file must be 10 MB or smaller.');
    }
  };

  const addRfqAttachments = (files: FileList | File[]) => {
    setRfqAttachmentError('');
    const incoming = Array.from(files);
    const invalid = incoming.find((file) => !allowedDocumentExtensions.test(file.name) || (file.type !== '' && !allowedDocumentTypes.includes(file.type)) || file.size > MAX_DOCUMENT_SIZE);
    if (invalid) {
      setRfqAttachmentError(invalid.size > MAX_DOCUMENT_SIZE ? `${invalid.name} exceeds the 10 MB limit.` : `Choose PDF, JPG, JPEG, or PNG files. ${invalid.name} is not supported.`);
      return;
    }
    setRfqAttachments((current) => [...current, ...incoming]);
    setRfqPreviewReady(false);
  };

  const prepareAssignment = async (requireComplete: boolean) => {
    const nextErrors: Record<string, string> = {};
    const id = requisitionId(requisition);
    if (!id) nextErrors.requisition = 'Enter a requisition reference such as REQ-2418.';
    if (requireComplete && !supplier.trim()) nextErrors.supplier = 'Enter the proposed supplier.';
    if (requireComplete && (!amount || Number(amount) <= 0)) {
      nextErrors.amount = 'Enter an amount greater than zero.';
    }
    if (requireComplete && !reason) nextErrors.reason = 'Select a reason for using single-source procurement.';
    if (requireComplete && justification.trim().length < 50) {
      nextErrors.justification = 'Explain the reason in at least 50 characters.';
    }
    if (documentError) nextErrors.document = documentError;

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return null;
    }

    if (rulesLoading) {
      setStatus('Procurement rules are still loading. Try again in a moment.');
      return null;
    }
    if (rulesError) {
      setStatus(`Procurement rules are unavailable: ${rulesError}`);
      return null;
    }

    try {
      const record = await requisitionsApi.getVisible(id!);
      setLinkedRequisition(record);
      if (record.status !== 'APPROVED') {
        setErrors({ requisition: 'Choose a requisition that has completed its initial approval.' });
        return null;
      }
      if (record.sourcing_status === 'PENDING_APPROVAL' || record.sourcing_status === 'APPROVED') {
        setErrors({ requisition: 'This requisition already has a submitted procurement decision.' });
        return null;
      }
      const rule = matchingSingleSourceRule(record, rules);
      if (!rule) {
        setErrors({
          requisition: 'No active single-source procurement rule matches this requisition amount.',
        });
        return null;
      }
      if (requireComplete && !document && !record.single_source_evidence_url) {
        setErrors({ document: 'Attach a supporting document before submitting.' });
        return null;
      }

      setErrors({});
      return { id: record.id, rule, record };
    } catch (error) {
      setErrors({
        requisition: error instanceof Error ? error.message : 'The requisition could not be loaded.',
      });
      return null;
    }
  };

  const saveAssignment = async (requireComplete: boolean) => {
    setStatus('');
    const assignment = await prepareAssignment(requireComplete);
    if (!assignment) return;

    setBusy(true);
    try {
      const savedRecord = await requisitionsApi.saveProcurementMethod(assignment.id, {
        procurementRuleId: assignment.rule.id,
        proposedSupplier: supplier.trim(),
        estimatedAmount: amount,
        reasonCategory: reason,
        justification: justification.trim(),
        evidence: document,
      });
      setLinkedRequisition(savedRecord);
      return { ...assignment, record: savedRecord };
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The procurement details could not be saved.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    const assignment = await saveAssignment(false);
    if (assignment) {
      setStatus(`Draft saved for REQ-${assignment.id}. It is not in the approval queue yet.`);
    }
  };

  const handleContinue = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const assignment = await saveAssignment(true);
    if (!assignment) return;

    setBusy(true);
    try {
      const submittedRecord = await requisitionsApi.submitProcurementMethod(assignment.id);
      setLinkedRequisition(submittedRecord);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      setStatus(
        `REQ-${assignment.id} was sent to the configured approval route. The single-source decision skips competitive tendering.`,
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The procurement decision could not be submitted.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishSolicitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus('');
    const nextErrors: Record<string, string> = {};
    const id = requisitionId(requisition);
    const deadline = new Date(closingAt);
    if (!id) nextErrors.rfqRequisition = 'Enter a requisition reference such as REQ-2418.';
    if (!rfqTitle.trim()) nextErrors.rfqTitle = 'Enter an RFQ/RFP title.';
    if (!rfqDescription.trim()) nextErrors.rfqDescription = 'Describe the goods or services being requested.';
    if (!closingAt || Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      nextErrors.closingAt = 'Choose a future closing date and time.';
    }
    if (!selectedSuppliers.length) nextErrors.suppliers = 'Select at least one active supplier.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (suppliersError || suppliersLoading || rulesLoading || rulesError) {
      setStatus('Supplier and procurement rule data must be available before publishing.');
      return;
    }

    setBusy(true);
    try {
      const record = await requisitionsApi.getVisible(id!);
      setLinkedRequisition(record);
      if (!rfqSpecifications.trim()) setRfqSpecifications(record.technical_specifications || '');
      if (record.status !== 'APPROVED') {
        setErrors({ rfqRequisition: 'Choose a requisition that has completed its initial approval.' });
        return;
      }
      const rule = matchingMethodRule(record, rules, ['rfq']);
      if (!rule) {
        setErrors({ rfqRequisition: 'No active RFQ rule matches this requisition amount.' });
        return;
      }
      const activeSupplierIds = new Set(suppliers.map((supplier) => supplier.id));
      const invitedSupplierIds = selectedSuppliers.filter((supplierId) => activeSupplierIds.has(supplierId));
      if (!invitedSupplierIds.length) {
        setErrors({ suppliers: 'Select at least one active supplier.' });
        return;
      }

      setRfqPreviewReady(true);
      setStatus(`${publishedSolicitationType} details are validated. Review the preview below; publishing and supplier invitations are unavailable until the RFQ endpoint is connected.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The RFQ/RFP details could not be validated.');
    } finally {
      setBusy(false);
    }
  };

  const handleValidateTender = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus('');
    const nextErrors: Record<string, string> = {};
    const id = requisitionId(requisition);
    const deadline = new Date(closingAt);
    if (!id) nextErrors.tenderRequisition = 'Enter a requisition reference such as REQ-2418.';
    if (!tenderTitle.trim()) nextErrors.tenderTitle = 'Enter a tender title.';
    if (!tenderDescription.trim()) nextErrors.tenderDescription = 'Describe the goods or services being tendered.';
    if (!tenderCriteria.trim()) nextErrors.tenderCriteria = 'Enter the criteria suppliers will be evaluated against.';
    if (!closingAt || Number.isNaN(deadline.getTime()) || deadline <= new Date()) nextErrors.tenderClosingAt = 'Choose a future closing date and time.';
    if (sourcingRoute === 'restricted_tender' && !selectedSuppliers.length) nextErrors.tenderSuppliers = 'Select at least one supplier for this restricted tender.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (sourcingRoute === 'restricted_tender' && (suppliersLoading || suppliersError)) {
      setStatus('Active supplier data must be available before validating a restricted tender.');
      return;
    }

    setBusy(true);
    try {
      const record = await requisitionsApi.getVisible(id!);
      setLinkedRequisition(record);
      if (record.status !== 'APPROVED') {
        setErrors({ tenderRequisition: 'Choose a requisition that has completed its initial approval.' });
        return;
      }
      setTenderPreviewReady(true);
      setStatus('Tender details are validated. Review the preview below; publishing and bid receipt are unavailable until the tender service is connected.');
    } catch (error) {
      setErrors({ tenderRequisition: error instanceof Error ? error.message : 'The requisition could not be loaded.' });
    } finally {
      setBusy(false);
    }
  };


  const displayedRequisitionId = requisitionId(requisition);
  const workflowStatus = linkedRequisition?.sourcing_status ?? (displayedRequisitionId ? 'Not checked' : 'Needs requisition');
  const workflowStatusLabel = workflowStatus.replace(/_/g, ' ').toLowerCase();
  const workflowStep = linkedRequisition?.current_level_name
    || linkedRequisition?.workflow_route_name
    || (sourcingRoute === 'single_source'
      ? 'Single-source justification'
      : sourcingRoute === 'open_tender'
        ? 'Open tender requirements'
        : sourcingRoute === 'restricted_tender'
          ? 'Restricted tender requirements'
          : 'RFQ / RFP details');
  const workflowNextAction = !linkedRequisition
    ? 'Enter a requisition reference and validate it to load its workflow.'
    : linkedRequisition.status !== 'APPROVED'
      ? 'Complete the requisition approval before continuing.'
      : linkedRequisition.sourcing_status === 'PENDING_APPROVAL'
        ? 'Await the procurement approval decision.'
        : sourcingRoute === 'single_source'
          ? 'Complete the justification and attach supporting evidence.'
          : sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp'
            ? 'Validate the details. Publishing awaits the RFQ/RFP backend endpoint.'
            : 'Review the required documents and response deadlines.';
  const budgetSummary = linkedRequisition?.department_budget;
  const sourcingRecords = overviewRecords.filter((record) => record.status === 'APPROVED' && (record.procurement_method || record.procurement_rule || record.sourcing_status !== 'NOT_ASSIGNED'));
  const rfqRecords = sourcingRecords.filter((record) => /rfq|quotation|rfp|proposal/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`));
  const proposalRecords = rfqRecords.filter((record) => /rfp|proposal/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`));
  const tenderRecords = sourcingRecords.filter((record) => /tender/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`));
  const directRecords = sourcingRecords.filter((record) => /direct|single/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`));
  const readyToConvertRecords = overviewRecords.filter((record) => {
    if (record.status !== 'APPROVED') return false;
    const methodText = `${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`;
    const hasRfqMethod = /rfq|quotation|rfp|proposal/i.test(methodText);
    const methodApproved = record.sourcing_status === 'APPROVED' || (!record.sourcing_status && Boolean(record.procurement_method));
    return hasRfqMethod && methodApproved;
  });
  const selectedConversionRecords = readyToConvertRecords.filter((record) => selectedConversionIds.includes(record.id));
  const visibleRfqRecords = rfqRecords
    .filter((record) => !overviewSearch.trim() || [requestCode(record.id), record.title, record.procurement_method_display ?? '', record.proposed_supplier ?? ''].some((value) => value.toLowerCase().includes(overviewSearch.trim().toLowerCase())));
  const visibleSourcingRecords = (overviewTab === 'RFQs / RFPs' ? rfqRecords : overviewTab === 'Tenders' ? tenderRecords : overviewTab === 'Direct Procurement' ? directRecords : sourcingRecords)
    .filter((record) => !overviewSearch.trim() || [requestCode(record.id), record.title, record.procurement_method_display ?? '', record.proposed_supplier ?? ''].some((value) => value.toLowerCase().includes(overviewSearch.trim().toLowerCase())));
  const selectedRfqRecords = rfqRecords.filter((record) => selectedRfqIds.includes(record.id));
  const visibleSelectedRfqIds = selectedRfqRecords.map((record) => record.id);
  const visibleRfqSuppliers = suppliers.filter((supplier) =>
    !rfqSupplierSearch.trim() || `${supplier.name} ${supplier.email}`.toLowerCase().includes(rfqSupplierSearch.trim().toLowerCase()),
  );
  const batchRequisitionRecords = overviewRecords.filter((record) =>
    record.status === 'APPROVED' && Boolean(matchingMethodRule(record, rules, ['rfq'])),
  );
  const batchDepartments = [...new Set(batchRequisitionRecords.map((record) => record.department_name || 'Department not recorded'))].sort();
  const visibleBatchRequisitions = batchRequisitionRecords.filter((record) => {
    const term = batchSearch.trim().toLowerCase();
    const departmentName = record.department_name || 'Department not recorded';
    const matchesSearch = !term || `${requestCode(record.id)} ${record.title} ${departmentName}`.toLowerCase().includes(term);
    return matchesSearch && (batchDepartment === 'All departments' || departmentName === batchDepartment);
  });
  const selectedBatchRequisitions = batchRequisitionRecords.filter((record) => selectedRfqIds.includes(record.id));

  if (initialDraftId != null) {
    const initialDraft = overviewRecords.find((record) => record.id === initialDraftId);
    if (overviewLoading || suppliersLoading || rulesLoading) {
      return (
        <section className="rounded-xl border border-line bg-panel p-6 text-sm text-muted" role="status">
          Loading saved sourcing draft…
        </section>
      );
    }
    if (!initialDraft) {
      return (
        <section className="rounded-xl border border-line bg-panel p-6" role="alert">
          <p className="m-0 text-sm text-content">This sourcing draft is no longer available.</p>
          <button type="button" onClick={onInitialDraftBack} className="mt-3 rounded-lg border border-line px-4 py-2 text-xs font-semibold text-content hover:bg-surface">
            Back to drafts
          </button>
        </section>
      );
    }
    return (
      <SingleSourceWorkspace
        records={overviewRecords}
        rules={rules}
        suppliers={suppliers}
        suppliersLoading={suppliersLoading}
        suppliersError={suppliersError}
        rulesLoading={rulesLoading}
        rulesError={rulesError}
        initialDraft={initialDraft}
        onViewDrafts={() => onViewDrafts('Single-source')}
        onBack={onInitialDraftBack ?? (() => navigate('My Drafts'))}
      />
    );
  }

  const toggleRfq = (id: number, checked: boolean) => {
    setSelectedRfqIds((current) => checked
      ? [...new Set([...current, id])]
      : current.filter((selectedId) => selectedId !== id));
  };

  const toggleConversion = (id: number, checked: boolean) => {
    setSelectedConversionIds((current) => checked
      ? [...new Set([...current, id])]
      : current.filter((selectedId) => selectedId !== id));
  };

  const startCombinedRfqDraft = (ids: number[]) => {
    setRfqBatchMode('single');
    setSourcingRoute('rfq_rfp');
    setRfqBuilderInitialIds(ids);
    setSelectedConversionIds([]);
    setPageView('rfq-create');
  };

  const startSeparateRfqDrafts = (ids: number[]) => {
    setRfqBatchMode('multiple');
    setSourcingRoute('rfq_rfp');
    setSelectedRfqIds(ids);
    setMultipleRfqStep(1);
    setStatus('');
    setSelectedConversionIds([]);
    setPageView('multiple-rfq');
  };

  const openRfqRoute = (record: RequisitionRecord) => {
    const isRfp = /rfp|proposal/i.test(`${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''}`);
    const route = isRfp ? 'rfp' : 'rfq_rfp';
    setRequisition(requestCode(record.id));
    setLinkedRequisition(record);
    setSourcingRoute(route);
    setRouteChoice(route);
    setRfqTitle(record.title);
    setRfqDescription(record.justification || record.comments || '');
    setRfqSpecifications(record.technical_specifications || '');
    setRfqDeliveryLocation(record.campus || '');
    setRfqItems(record.items.map((item, index) => ({
      id: `requisition-${record.id}-${item.id || index}`,
      description: item.item_name || item.custom_name || item.catalogue_item_name || '',
      quantity: String(item.quantity ?? ''),
      unit: item.unit || 'Each',
      specification: item.custom_details || item.notes || '',
    })));
    setSelectedSuppliers([]);
    setClosingAt('');
    setRfqPreviewReady(false);
    setErrors({});
    setStatus('');
    setRfqBuilderInitialIds([record.id]);
    setPageView(isRfp ? 'rfp-create' : 'rfq-create');
  };

  const lookupRfqRequisition = async () => {
    setStatus('');
    const id = requisitionId(requisition);
    if (!id) {
      setErrors((current) => ({ ...current, rfqRequisition: 'Enter a requisition reference such as REQ-2418.' }));
      setLinkedRequisition(null);
      return;
    }
    setBusy(true);
    try {
      const record = await requisitionsApi.getVisible(id);
      if (record.status !== 'APPROVED') {
        setLinkedRequisition(null);
        setErrors((current) => ({ ...current, rfqRequisition: 'Choose a requisition that has completed its initial approval.' }));
        return;
      }
      if (!matchingMethodRule(record, rules, ['rfq'])) {
        setLinkedRequisition(null);
        setErrors((current) => ({ ...current, rfqRequisition: 'No active RFQ rule matches this requisition amount.' }));
        return;
      }
      setLinkedRequisition(record);
      setRfqTitle(record.title);
      setRfqDescription(record.justification || record.comments || '');
      setRfqSpecifications(record.technical_specifications || '');
      setRfqDeliveryLocation(record.campus || '');
      setRfqItems(record.items.map((item, index) => ({
        id: `requisition-${record.id}-${item.id || index}`,
        description: item.item_name || item.custom_name || item.catalogue_item_name || '',
        quantity: String(item.quantity ?? ''),
        unit: item.unit || 'Each',
        specification: item.custom_details || item.notes || '',
      })));
      setErrors((current) => { const { rfqRequisition: _ignored, ...remaining } = current; return remaining; });
    } catch (error) {
      setLinkedRequisition(null);
      setErrors((current) => ({ ...current, rfqRequisition: error instanceof Error ? error.message : 'The requisition could not be loaded.' }));
    } finally {
      setBusy(false);
    }
  };

  const startSourcingRoute = (mode: 'single' | 'multiple' | 'other') => {
    setCreateMenuOpen(false);
    setErrors({});
    setStatus('');
    if (mode === 'other') {
      setRouteChoice('');
      setSourcingRoute('open_tender');
      setRfqBatchMode(null);
    } else {
      setRouteChoice('rfq_rfp');
      setSourcingRoute('rfq_rfp');
      setRfqBatchMode(mode);
    }
    setPageView('route-select');
  };

  if (pageView === 'overview') {
    return (
      <DashboardPageLayout
        eyebrow="Home / Sourcing / Sourcing Overview"
        title="Sourcing Overview"
        description="Track sourcing from method assignment through supplier quotations and award."
        controls={(
          <div className="flex items-center gap-2">
            <div
              className="relative"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCreateMenuOpen(false);
              }}
            >
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={createMenuOpen}
                onClick={() => setCreateMenuOpen((open) => !open)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#704cf3] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#5d3de0]"
              >
                + Create Sourcing <LuChevronDown size={14} aria-hidden="true" />
              </button>
              {createMenuOpen && (
                <div role="menu" aria-label="Create sourcing options" className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-panel shadow-xl">
                  <button type="button" role="menuitem" onClick={() => startSourcingRoute('single')} className="block w-full border-b border-line px-4 py-3 text-left hover:bg-surface">
                    <strong className="block text-sm text-content">One RFQ document</strong>
                    <span className="mt-1 block text-xs text-muted">Combine one or more requisitions</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => startSourcingRoute('multiple')} className="block w-full border-b border-line px-4 py-3 text-left hover:bg-surface">
                    <strong className="block text-sm text-content">Separate RFQs</strong>
                    <span className="mt-1 block text-xs text-muted">One per requisition, sent together</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => startSourcingRoute('other')} className="block w-full px-4 py-3 text-left hover:bg-surface">
                    <strong className="block text-sm text-content">Another route…</strong>
                    <span className="mt-1 block text-xs text-muted">RFP, tender or single-source</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        className="procurement-sourcing-overview"
      >
        <ProcurementWorkflowStages
          activeLabel="Sourcing"
          navigate={navigate}
          onStageClick={(label, page) => {
            if (label === 'Sourcing') setPageView('overview');
            else navigate(page);
          }}
        />
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Sourcing summary">
          <ProcurementMetricCard icon={<LuClipboardList size={18} />} label="Active sourcing" value={overviewLoading ? '…' : sourcingRecords.length} detail="Approved requisitions with a method" />
          <ProcurementMetricCard icon={<LuFileText size={18} />} label="RFQ / RFP routes" value={overviewLoading ? '…' : rfqRecords.length} detail="Using an RFQ or RFP method" />
          <ProcurementMetricCard icon={<LuSend size={18} />} label="Tender routes" value={overviewLoading ? '…' : tenderRecords.length} detail="Open or restricted tender" />
          <ProcurementMetricCard icon={<LuArrowRight size={18} />} label="Direct procurement" value={overviewLoading ? '…' : directRecords.length} detail="Direct or single-source method" />
        </section>
        {overviewLoading ? <section className="rounded-xl border border-line bg-panel p-5" aria-label="Ready to convert"><p className="m-0 text-xs text-muted" role="status">Checking approved requisitions ready for conversion…</p></section> : overviewError ? null : (
          <ReadyToConvertPanel
            records={readyToConvertRecords}
            selectedIds={selectedConversionIds}
            onToggle={toggleConversion}
            onToggleAll={(checked) => setSelectedConversionIds(checked ? readyToConvertRecords.map((record) => record.id) : [])}
            onCombineRfq={() => startCombinedRfqDraft(selectedConversionRecords.map((record) => record.id))}
            onSeparateRfqs={() => startSeparateRfqDrafts(selectedConversionRecords.map((record) => record.id))}
            onConvert={openRfqRoute}
          />
        )}
        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="m-0 text-base font-bold text-content">Sourcing pipeline</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Explore approved requisitions by sourcing route.</p>
            </div>
            <label className="relative block w-full sm:max-w-[320px]" htmlFor="sourcing-overview-search">
              <span className="sr-only">Search sourcing records</span>
              <LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={15} />
              <input
                id="sourcing-overview-search"
                value={overviewSearch}
                onChange={(event) => setOverviewSearch(event.target.value)}
                placeholder="Search by reference, description…"
                className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-xs text-content placeholder:text-muted"
              />
            </label>
          </div>
          <div className="flex gap-5 overflow-x-auto border-b border-line px-4" role="tablist" aria-label="Sourcing record views">
            {['Sourcing Pipeline', 'RFQs / RFPs', 'Tenders', 'Direct Procurement'].map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={overviewTab === tab}
                onClick={() => setOverviewTab(tab)}
                className={`shrink-0 border-b-2 px-1 py-3 text-xs font-semibold transition-colors ${overviewTab === tab ? 'border-[#704cf3] text-[#704cf3]' : 'border-transparent text-muted hover:text-[#704cf3]'}`}
              >
                {tab}
                {tab === 'Sourcing Pipeline' ? ` (${sourcingRecords.length})` : tab === 'RFQs / RFPs' ? ` (${rfqRecords.length})` : tab === 'Tenders' ? ` (${tenderRecords.length})` : ` (${directRecords.length})`}
              </button>
            ))}
          </div>
          {overviewTab === 'RFQs / RFPs' ? (
            overviewLoading ? (
              <p className="m-0 p-6 text-sm text-muted" role="status">Loading sourcing records…</p>
            ) : overviewError ? (
              <div className="p-6" role="alert"><p className="m-0 text-sm text-red-700 dark:text-red-300">{overviewError}</p></div>
            ) : (
              <RfqOverviewPanel
                records={visibleRfqRecords}
                selectedRecords={selectedRfqRecords}
                selectedIds={visibleSelectedRfqIds}
                reviewOpen={rfqReviewOpen}
                onToggle={toggleRfq}
                onToggleAll={(checked) => setSelectedRfqIds((current) => checked
                  ? [...new Set([...current, ...visibleRfqRecords.map((record) => record.id)])]
                  : current.filter((id) => !visibleRfqRecords.some((record) => record.id === id)))}
                onClear={() => setSelectedRfqIds([])}
                onReview={() => setRfqReviewOpen(true)}
                onCloseReview={() => setRfqReviewOpen(false)}
                onOpen={openRfqRoute}
              />
            )
          ) : overviewLoading ? (
            <p className="m-0 p-6 text-sm text-muted" role="status">Loading sourcing records…</p>
          ) : overviewError ? (
            <div className="p-6" role="alert"><p className="m-0 text-sm text-red-700 dark:text-red-300">{overviewError}</p></div>
          ) : visibleSourcingRecords.length === 0 ? (
            <p className="m-0 p-8 text-sm text-muted">No sourcing records match this view yet. Start one with <strong>+ Create Sourcing</strong>.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="bg-table text-muted">
                  <tr>{['Requisition', 'Description', 'Method', 'Proposed supplier', 'Stage', 'Action'].map((label) => <th key={label} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {visibleSourcingRecords.map((record) => (
                    <tr key={record.id} className="border-t border-line text-content hover:bg-surface/70">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">{requestCode(record.id)}</td>
                      <td className="max-w-56 truncate px-4 py-3" title={record.title}>{record.title}</td>
                      <td className="px-4 py-3">{record.procurement_method_display || 'Method not specified'}</td>
                      <td className="px-4 py-3">{record.proposed_supplier || 'Supplier not selected'}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">{(record.sourcing_status || record.status_display).replace(/_/g, ' ')}</span></td>
                      <td className="px-4 py-3"><button type="button" onClick={() => { setRouteChoice(''); setPageView('route-select'); }} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-blue-700">Open route <LuArrowRight size={13} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="m-0 border-t border-line px-4 py-3 text-[10px] text-muted">RFQ draft, supplier invitation, and closing details are not exposed by the current backend, so those values are shown as unavailable.</p>
        </section>
      </DashboardPageLayout>
    );
  }

  if (pageView === 'route-select') {
    const routeOptions = [
      { value: 'rfq_rfp', label: 'Request for quotation (RFQ)', description: 'Clearly specified purchases. Suppliers send priced quotations and price decides.' },
      { value: 'rfp', label: 'Request for proposal (RFP)', description: 'Complex services. Suppliers propose a solution, scored on quality and price.' },
      { value: 'open_tender', label: 'Open tender', description: 'Public invitation to bid. Sealed bids, strict compliance, formal opening.' },
      { value: 'restricted_tender', label: 'Restricted tender', description: 'Formal bidding limited to shortlisted or pre-qualified suppliers.' },
      { value: 'single_source', label: 'Single-source procurement', description: 'Direct award to one supplier, with a written justification.' },
    ] as const;
    const selectedRoute = routeOptions.find((option) => option.value === routeChoice);

    const continueWithRoute = () => {
      if (!routeChoice) return;
      setSourcingRoute(routeChoice);
      if (routeChoice === 'single_source') {
        setPageView('single-source-create');
        return;
      }
      if (routeChoice === 'rfp') {
        setRfqBuilderInitialIds([]);
        setPageView('rfp-create');
        return;
      }
      if (routeChoice === 'restricted_tender') {
        setPageView('restricted-tender-create');
        return;
      }
      if (routeChoice === 'open_tender') {
        setPageView('open-tender-create');
        return;
      }
      setPageView('form');
    };

    const continueWithRfqCount = (mode: 'single' | 'multiple') => {
      setRfqBatchMode(mode);
      setSourcingRoute('rfq_rfp');
      setRfqBuilderInitialIds([]);
      if (mode === 'multiple') {
        setSelectedRfqIds([]);
        setMultipleRfqStep(1);
        setStatus('');
        setPageView('multiple-rfq');
      } else {
        setPageView('rfq-create');
      }
    };

    return (
      <DashboardPageLayout
        eyebrow="Home / Sourcing / Create Sourcing"
        title="Choose a sourcing route"
        description="Select a route to open its sourcing form."
        controls={(
          <button type="button" onClick={() => setPageView('overview')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">
            Back to overview
          </button>
        )}
        className="procurement-sourcing-overview"
      >
        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="sourcing-route-heading">
          <h2 id="sourcing-route-heading" className="mb-4 mt-0 text-sm font-bold text-content">Sourcing route</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {routeOptions.map((option) => {
              const selected = routeChoice === option.value;
              return (
                <label key={option.value} className={`flex min-h-32 cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${selected ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line bg-panel hover:bg-surface'}`}>
                  <input
                    type="radio"
                    name="sourcing-route"
                    value={option.value}
                    checked={selected}
                    onChange={() => {
                      setRouteChoice(option.value);
                      setSourcingRoute(option.value);
                      if (option.value !== 'rfq_rfp') setRfqBatchMode(null);
                      else if (!rfqBatchMode) setRfqBatchMode('single');
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#704cf3]"
                  />
                  <span>
                    <strong className="block text-sm font-semibold text-content">{option.label}</strong>
                    <span className="mt-1 block text-xs leading-5 text-muted">{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        {routeChoice === 'rfq_rfp' && (
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-method-selected-heading">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="rfq-method-selected-heading" className="m-0 text-base font-bold text-content">How many RFQs are you sending?</h2>
              <span className="rounded-full bg-violet-100 px-3 py-1 text-[10px] font-semibold text-violet-800 dark:bg-violet-950/50 dark:text-violet-200">RFQ selected</span>
            </div>
            <p className="mb-0 mt-2 text-xs leading-5 text-muted">Compile requisitions into one RFQ document, or keep each requisition as its own RFQ and send them together.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <button type="button" onClick={() => continueWithRfqCount('single')} className="group rounded-xl border border-line !bg-white p-4 text-left !text-slate-900 transition-colors hover:border-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 dark:!bg-slate-900 dark:!text-slate-100">
                <strong className="block text-sm font-bold !text-slate-900 dark:!text-slate-100">One RFQ document</strong>
                <span className="mt-2 block text-xs leading-5 !text-slate-600 dark:!text-slate-300">Compile one or more approved requisitions into a single RFQ, with a lot for each, and send it to selected suppliers.</span>
                <span className="mt-3 block text-xs font-bold !text-sky-800 dark:!text-sky-300">Continue with one RFQ <LuArrowRight className="ml-1 inline" size={14} /></span>
              </button>
              <button type="button" onClick={() => continueWithRfqCount('multiple')} className="group rounded-xl border border-line !bg-white p-4 text-left !text-slate-900 transition-colors hover:border-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 dark:!bg-slate-900 dark:!text-slate-100">
                <strong className="block text-sm font-bold !text-slate-900 dark:!text-slate-100">Separate RFQs at once</strong>
                <span className="mt-2 block text-xs leading-5 !text-slate-600 dark:!text-slate-300">Keep one RFQ per requisition, with shared dates and suppliers, then review and send them together.</span>
                <span className="mt-3 block text-xs font-bold !text-sky-800 dark:!text-sky-300">Continue with separate RFQs <LuArrowRight className="ml-1 inline" size={14} /></span>
              </button>
            </div>
            <p className="mb-0 mt-4 text-[10px] leading-5 text-muted">The other routes open their own forms. This step only asks how many when RFQ is selected. <button type="button" onClick={() => { setRouteChoice('rfp'); setSourcingRoute('rfp'); }} className="font-semibold text-sky-800 underline underline-offset-2 dark:text-sky-300">Request for proposal</button> · <button type="button" onClick={() => { setRouteChoice('open_tender'); setSourcingRoute('open_tender'); }} className="font-semibold text-sky-800 underline underline-offset-2 dark:text-sky-300">Open or restricted tender</button></p>
          </section>
        )}

        {selectedRoute && routeChoice !== 'rfq_rfp' && (
          <div className="flex justify-end">
            <button type="button" onClick={continueWithRoute} className="rounded-lg bg-[#704cf3] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#5d3de0]">
              Continue with {selectedRoute.label} <LuArrowRight className="ml-1 inline" size={14} />
            </button>
          </div>
        )}
      </DashboardPageLayout>
    );
  }

  if (pageView === 'rfp-create') {
    return <RfpCreationWorkspace
      records={proposalRecords}
      initialIds={rfqBuilderInitialIds}
      suppliers={suppliers}
      suppliersLoading={suppliersLoading}
      suppliersError={suppliersError}
      rules={rules}
      onViewDrafts={() => onViewDrafts('RFP')}
      onBack={() => setPageView('overview')}
    />;
  }

  if (pageView === 'single-source-create') {
    return <SingleSourceWorkspace
      records={overviewRecords}
      rules={rules}
      suppliers={suppliers}
      suppliersLoading={suppliersLoading}
      suppliersError={suppliersError}
      rulesLoading={rulesLoading}
      rulesError={rulesError}
      onViewDrafts={() => onViewDrafts('Single-source')}
      onBack={() => setPageView('route-select')}
    />;
  }

  if (pageView === 'restricted-tender-create') {
    return <RestrictedTenderWorkspace
      records={overviewRecords}
      suppliers={suppliers}
      suppliersLoading={suppliersLoading}
      suppliersError={suppliersError}
      rules={rules}
      rulesLoading={rulesLoading}
      rulesError={rulesError}
      onViewDrafts={() => onViewDrafts('Tender')}
      onBack={() => setPageView('route-select')}
      onSwitchToOpen={() => { setSourcingRoute('open_tender'); setPageView('form'); }}
    />;
  }

  if (pageView === 'open-tender-create') {
    return <OpenTenderWorkspace
      records={overviewRecords}
      suppliers={suppliers}
      suppliersLoading={suppliersLoading}
      suppliersError={suppliersError}
      rules={rules}
      rulesLoading={rulesLoading}
      rulesError={rulesError}
      onViewDrafts={() => onViewDrafts('Tender')}
      onBack={() => setPageView('route-select')}
      onSwitchToOpen={() => { setSourcingRoute('restricted_tender'); setPageView('restricted-tender-create'); }}
    />;
  }

  if (pageView === 'rfq-create') {
    return <RfqCreationWorkspace
      records={rfqRecords}
      initialIds={rfqBuilderInitialIds}
      suppliers={suppliers}
      suppliersLoading={suppliersLoading}
      suppliersError={suppliersError}
      rules={rules}
      onViewDrafts={() => onViewDrafts('RFQ')}
      onBack={() => setPageView('overview')}
    />;
  }

  if (pageView === 'multiple-rfq') {
    const selectedBatchReady = selectedBatchRequisitions.filter((record) =>
      record.title.trim().length >= 10 && record.items.length > 0 && record.items.every((item) =>
        Boolean((item.item_name || item.custom_name || item.catalogue_item_name)?.trim()) && Number(item.quantity) > 0,
      ),
    );
    const batchNeedsAttention = selectedBatchRequisitions.length - selectedBatchReady.length;
    const batchTotalValue = selectedBatchRequisitions.reduce((total, record) => total + (requisitionValue(record) ?? 0), 0);
    const batchValueFormatter = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });
    const allVisibleSelected = visibleBatchRequisitions.length > 0 && visibleBatchRequisitions.every((record) => selectedRfqIds.includes(record.id));
    return (
      <DashboardPageLayout
        eyebrow="Sourcing / RFQs / New / Multiple"
        title="Create multiple RFQs"
        description="Send two or more RFQs in one go. Each requisition becomes its own RFQ with its own number, and suppliers receive a separate invitation for each."
        controls={<><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">Batch draft · {selectedRfqIds.length} RFQs</span><button type="button" onClick={() => onViewDrafts('RFQ')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Drafts</button><button type="button" onClick={() => setPageView('overview')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Sourcing Overview</button></>}
      >
        <section className="rounded-xl border border-line bg-panel p-4" aria-label="RFQ batch mode">
          <div className="inline-flex flex-wrap gap-1 rounded-lg bg-surface p-1">
            <button type="button" aria-pressed="false" onClick={() => { setRfqBatchMode('single'); setPageView('rfq-create'); }} className="rounded-md px-4 py-2 text-xs font-semibold text-content transition-colors hover:bg-panel">One RFQ document · combine requisitions</button>
            <button type="button" aria-pressed="true" className="rounded-md border border-line bg-panel px-4 py-2 text-xs font-semibold text-[#4b2ac7] shadow-sm">Separate RFQs · one per requisition</button>
          </div>
        </section>
        <section className="rounded-xl border border-line bg-panel p-4" aria-label="Multiple RFQ steps">
          <nav className="flex flex-wrap gap-2" aria-label="Batch creation steps">
            {['Choose requisitions', 'Shared settings', 'Review and send'].map((step, index) => {
              const stepNumber = (index + 1) as 1 | 2 | 3;
              const completed = stepNumber < multipleRfqStep;
              const active = stepNumber === multipleRfqStep;
              return <button key={step} type="button" aria-current={active ? 'step' : undefined} onClick={() => setMultipleRfqStep(stepNumber)} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${active ? 'border-[#704cf3] text-content' : completed ? 'border-[#704cf3] text-[#4b2ac7] hover:bg-[#efeaff]' : 'border-[#704cf3]/50 text-[#4b2ac7] hover:border-[#704cf3] hover:bg-[#efeaff]'}`}><span className={`grid size-5 place-items-center rounded-full text-[10px] ${active || completed ? 'bg-[#704cf3] text-white' : 'bg-[#efeaff] text-[#4b2ac7]'}`}>{completed ? '✓' : index + 1}</span>{step}</button>;
            })}
          </nav>
        </section>

        {multipleRfqStep === 1 && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(250px,0.78fr)]">
          <section className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="batch-requisitions-heading">
            <h2 id="batch-requisitions-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">1</span>Choose approved requisitions</h2>
            <p className="mb-0 mt-2 text-xs text-muted">Only approved requisitions that match an active RFQ rule are listed. Pick at least two.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
              <label className="sr-only" htmlFor="batch-requisition-search">Search requisitions</label>
              <div className="relative"><LuSearch size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input id="batch-requisition-search" className={`${inputClassName} pl-9`} value={batchSearch} onChange={(event) => setBatchSearch(event.target.value)} placeholder="Search by REQ number, title or department" /></div>
              <label className="sr-only" htmlFor="batch-department-filter">Filter by department</label>
              <select id="batch-department-filter" className={inputClassName} value={batchDepartment} onChange={(event) => setBatchDepartment(event.target.value)}><option>All departments</option>{batchDepartments.map((department) => <option key={department}>{department}</option>)}</select>
            </div>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                <thead className="bg-table text-[10px] uppercase tracking-wide text-muted"><tr>
                  <th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Select all visible requisitions" className="size-4 accent-[#704cf3]" checked={allVisibleSelected} onChange={(event) => { const visibleIds = visibleBatchRequisitions.map((record) => record.id); setSelectedRfqIds((current) => event.target.checked ? [...new Set([...current, ...visibleIds])] : current.filter((id) => !visibleIds.includes(id))); }} /></th>
                  {['Requisition', 'Description', 'Department', 'Value', 'Items'].map((heading) => <th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-line">
                  {visibleBatchRequisitions.map((record) => <tr key={record.id} className="hover:bg-surface/60">
                    <td className="px-3 py-2.5"><input type="checkbox" aria-label={`Select ${requestCode(record.id)}`} className="size-4 accent-[#704cf3]" checked={selectedRfqIds.includes(record.id)} onChange={(event) => toggleRfq(record.id, event.target.checked)} /></td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-bold text-content">{requestCode(record.id)}</td>
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-content" title={record.title}>{record.title}</td>
                    <td className="px-3 py-2.5 text-content">{record.department_name || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-content">{requisitionValue(record) == null ? 'Not priced' : `USh ${batchValueFormatter.format(requisitionValue(record)!)}`}</td>
                    <td className="px-3 py-2.5 text-content">{record.items.length}</td>
                  </tr>)}
                  {!overviewLoading && !rulesLoading && visibleBatchRequisitions.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted">{batchRequisitionRecords.length ? 'No requisitions match these filters.' : 'No approved requisitions are currently eligible for an RFQ batch.'}</td></tr>}
                  {(overviewLoading || rulesLoading) && <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted">Loading approved requisitions and RFQ rules…</td></tr>}
                </tbody>
              </table>
            </div>
            {overviewError && <p className="mb-0 mt-2 text-xs text-red-600" role="alert">Requisitions could not be loaded: {overviewError}</p>}
            {rulesError && <p className="mb-0 mt-2 text-xs text-red-600" role="alert">RFQ eligibility could not be checked: {rulesError}</p>}
            <p className="mb-0 mt-3 text-xs text-muted"><strong className="text-content">{selectedRfqIds.length} selected.</strong> Selecting a requisition will fill its title, scope and items for that RFQ.</p>
          </section>

          <aside className="space-y-3" aria-label="Batch summary and information">
            <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="batch-summary-heading">
              <h2 id="batch-summary-heading" className="m-0 text-sm font-bold text-content">Batch summary</h2>
              <dl className="mb-0 mt-4 space-y-3 text-xs">
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">RFQs in this batch</dt><dd className="mb-0 mt-1 font-semibold text-content">{selectedBatchRequisitions.length}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Ready to send</dt><dd className="mb-0 mt-1 font-semibold text-content">{selectedBatchReady.length}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Need attention</dt><dd className="mb-0 mt-1 font-semibold text-content">{batchNeedsAttention}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Supplier invitations</dt><dd className="mb-0 mt-1 text-content">Set in shared settings</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Total requisition value</dt><dd className="mb-0 mt-1 font-semibold text-content">USh {batchValueFormatter.format(batchTotalValue)}</dd></div>
              </dl>
            </section>
            <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="batch-help-heading">
              <h2 id="batch-help-heading" className="m-0 text-sm font-bold text-content">How a batch is sent</h2>
              <ul className="mb-0 mt-3 space-y-2 pl-4 text-xs leading-5 text-muted"><li>Each RFQ gets its own number and closing date.</li><li>Every RFQ is published on its own, so one issue does not stop the others.</li><li>Suppliers receive one invitation per RFQ, never a combined one.</li><li>After sending, you get a result page with each RFQ’s status.</li></ul>
            </section>
          </aside>
        </div>}

        {multipleRfqStep === 1 && <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 text-xs text-muted">Select at least two approved requisitions to continue.</p>
          <button type="button" disabled={selectedRfqIds.length < 2} onClick={() => setMultipleRfqStep(2)} className="rounded-lg bg-[#704cf3] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5d3de0] disabled:cursor-not-allowed disabled:opacity-45">Continue to shared settings</button>
        </div>}

        {multipleRfqStep === 2 && (() => {
          const supplierOptions = suppliers.filter((supplier) =>
            !batchSupplierSearch.trim() || `${supplier.name} ${supplier.email}`.toLowerCase().includes(batchSupplierSearch.trim().toLowerCase()),
          );
          const requiredQuotes = selectedBatchRequisitions.map((record) => matchingMethodRule(record, rules, ['rfq'])?.minimum_quotes ?? 0);
          const minimumQuotesText = !selectedBatchRequisitions.length
            ? 'Select requisitions to calculate'
            : requiredQuotes.every((count) => count === requiredQuotes[0])
              ? `${requiredQuotes[0]} (from your procurement rule)`
              : 'Varies by procurement rule';
          const batchSupplierCountMeetsMinimum = selectedBatchRequisitions.every((record) => batchSupplierIds.length >= (matchingMethodRule(record, rules, ['rfq'])?.minimum_quotes ?? 0));
          return <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(250px,0.78fr)]">
            <section className="rounded-xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="batch-shared-settings-heading">
              <h2 id="batch-shared-settings-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">2</span>Shared settings</h2>
              <p className="mb-0 mt-2 text-xs text-muted">Applied to every RFQ in this batch. You can override a setting for a single RFQ in the next section.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div><label htmlFor="batch-closing-date" className="mb-2 block text-xs font-semibold text-content">Closing date and time (EAT) <span className="text-red-600">*</span></label><input id="batch-closing-date" className={inputClassName} type="datetime-local" min={localDateTimeMin()} value={batchClosingAt} onChange={(event) => setBatchClosingAt(event.target.value)} /></div>
                <div><label htmlFor="batch-delivery-location" className="mb-2 block text-xs font-semibold text-content">Delivery location <span className="text-red-600">*</span></label><input id="batch-delivery-location" className={inputClassName} value={batchDeliveryLocation} onChange={(event) => setBatchDeliveryLocation(event.target.value)} placeholder="e.g. Head office, Kampala" /></div>
                <div><label htmlFor="batch-delivery-days" className="mb-2 block text-xs font-semibold text-content">Delivery within (days) <span className="text-red-600">*</span></label><input id="batch-delivery-days" className={inputClassName} type="number" min="1" step="1" value={batchDeliveryDays} onChange={(event) => setBatchDeliveryDays(event.target.value)} /></div>
                <div><label htmlFor="batch-quotation-validity" className="mb-2 block text-xs font-semibold text-content">Quotation valid for (days) <span className="text-red-600">*</span></label><input id="batch-quotation-validity" className={inputClassName} type="number" min="1" step="1" value={batchQuotationValidityDays} onChange={(event) => setBatchQuotationValidityDays(event.target.value)} /></div>
                <div className="sm:col-span-2"><label htmlFor="batch-payment-terms" className="mb-2 block text-xs font-semibold text-content">Payment terms</label><input id="batch-payment-terms" className={inputClassName} value={batchPaymentTerms} onChange={(event) => setBatchPaymentTerms(event.target.value)} placeholder="e.g. 30 days after delivery and invoice" /></div>
              </div>

              <fieldset className="mt-5 border-0 p-0">
                <legend className="mb-2 text-xs font-semibold text-content">Suppliers to invite <span className="text-red-600">*</span></legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${batchSupplierMode === 'same' ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="batch-supplier-mode" value="same" className="mt-0.5 accent-[#704cf3]" checked={batchSupplierMode === 'same'} onChange={() => setBatchSupplierMode('same')} /><span><span className="block text-xs font-semibold text-content">Same suppliers for every RFQ</span><span className="mt-1 block text-[10px] leading-4 text-muted">Pick once. Each supplier gets a separate invitation per RFQ.</span></span></label>
                  <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${batchSupplierMode === 'per-rfq' ? 'border-[#704cf3] bg-violet-50/70 dark:bg-violet-950/20' : 'border-line hover:bg-surface'}`}><input type="radio" name="batch-supplier-mode" value="per-rfq" className="mt-0.5 accent-[#704cf3]" checked={batchSupplierMode === 'per-rfq'} onChange={() => setBatchSupplierMode('per-rfq')} /><span><span className="block text-xs font-semibold text-content">Choose suppliers per RFQ</span><span className="mt-1 block text-[10px] leading-4 text-muted">Best when the RFQs are for different categories.</span></span></label>
                </div>
              </fieldset>

              <div className="mt-4">
                <div className="flex flex-wrap gap-2">
                  {batchSupplierIds.map((supplierId) => {
                    const selectedSupplier = suppliers.find((supplier) => supplier.id === supplierId);
                    if (!selectedSupplier) return null;
                    return <span key={supplierId} className="inline-flex items-center gap-2 rounded-full bg-[#efeaff] px-3 py-1.5 text-[10px] font-semibold text-[#4b2ac7]">{selectedSupplier.name}<button type="button" onClick={() => setBatchSupplierIds((current) => current.filter((id) => id !== supplierId))} aria-label={`Remove ${selectedSupplier.name}`} className="text-[#4b2ac7] hover:text-red-600">×</button></span>;
                  })}
                </div>
                <label htmlFor="batch-supplier-search" className="mb-2 mt-4 block text-xs font-semibold text-content">Add supplier</label>
                <div className="relative">
                  <input id="batch-supplier-search" className={inputClassName} value={batchSupplierSearch} onChange={(event) => setBatchSupplierSearch(event.target.value)} placeholder="Search suppliers by name" aria-expanded={Boolean(batchSupplierSearch.trim())} aria-controls="batch-supplier-options" />
                  {batchSupplierSearch.trim() && <div id="batch-supplier-options" className="absolute inset-x-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-panel shadow-lg" role="listbox" aria-label="Supplier search results">
                    {suppliersLoading && <p className="m-0 px-3 py-2 text-xs text-muted" role="status">Loading suppliers…</p>}
                    {!suppliersLoading && suppliersError && <p className="m-0 px-3 py-2 text-xs text-red-600" role="alert">Suppliers could not be loaded: {suppliersError}</p>}
                    {!suppliersLoading && !suppliersError && supplierOptions.filter((supplier) => !batchSupplierIds.includes(supplier.id)).map((supplier) => <button key={supplier.id} type="button" role="option" aria-selected="false" onClick={() => { setBatchSupplierIds((current) => [...new Set([...current, supplier.id])]); setBatchSupplierSearch(''); }} className="block w-full border-b border-line px-3 py-2 text-left last:border-0 hover:bg-surface"><span className="block text-xs font-semibold text-content">{supplier.name}</span><span className="block text-[10px] text-muted">{supplier.email}</span></button>)}
                    {!suppliersLoading && !suppliersError && supplierOptions.filter((supplier) => !batchSupplierIds.includes(supplier.id)).length === 0 && <p className="m-0 px-3 py-2 text-xs text-muted">No matching suppliers available.</p>}
                  </div>}
                </div>
                {suppliersError && <p className="mb-0 mt-2 text-xs text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>}
                <p className={`mb-0 mt-2 text-[10px] ${batchSupplierCountMeetsMinimum ? 'text-muted' : 'text-amber-700'}`}>{batchSupplierIds.length} suppliers selected · Minimum per RFQ: {minimumQuotesText}</p>
              </div>
            </section>
            <aside className="rounded-xl border border-line bg-panel p-4" aria-label="Shared settings guidance">
              <h2 className="m-0 text-sm font-bold text-content">Batch settings</h2>
              <p className="mb-0 mt-2 text-xs leading-5 text-muted">These details are shared across all {selectedBatchRequisitions.length} selected RFQs. You can adjust an individual RFQ in the review step.</p>
              {!selectedBatchRequisitions.length && <p className="mb-0 mt-3 rounded-lg bg-surface p-3 text-xs text-muted" role="status">No requisitions are selected yet. You can review these settings now; return to Choose requisitions when eligible requests are available.</p>}
              <div className="mt-4 rounded-lg bg-surface p-3 text-xs text-muted">{batchSupplierMode === 'same' ? 'The selected suppliers will receive a separate invitation for each RFQ.' : 'The selected suppliers will be available for assignment to each RFQ.'}</div>
            </aside>
            <div className="flex flex-wrap justify-between gap-3 xl:col-span-2"><button type="button" onClick={() => setMultipleRfqStep(1)} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-semibold text-content hover:bg-surface">Back to requisitions</button><button type="button" onClick={() => { setStatus(''); setEditingBatchRfqId(null); setMultipleRfqStep(3); }} className="rounded-lg bg-[#704cf3] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5d3de0]">Review and send</button></div>
          </div>;
        })()}

        {multipleRfqStep === 3 && (() => {
          const reviewedRows = selectedBatchRequisitions.map((record) => {
            const override = batchRfqOverrides[record.id] ?? {};
            const title = batchRfqTitles[record.id] ?? record.title;
            const closing = override.closingAt ?? batchClosingAt;
            const supplierIds = override.supplierIds ?? batchSupplierIds;
            const minimum = matchingMethodRule(record, rules, ['rfq'])?.minimum_quotes ?? 0;
            const date = closing ? new Date(closing) : null;
            const issues: string[] = [];
            if (title.trim().length < 10) issues.push('Title must be at least 10 characters');
            if (!date || Number.isNaN(date.getTime()) || date <= new Date()) issues.push('Closing date is required');
            if (supplierIds.length < minimum) issues.push(`Needs ${minimum - supplierIds.length} more supplier${minimum - supplierIds.length === 1 ? '' : 's'}`);
            const itemsReady = record.items.length > 0 && record.items.every((item) => Boolean((item.item_name || item.custom_name || item.catalogue_item_name)?.trim()) && Number(item.quantity) > 0);
            if (!itemsReady) issues.push('Check requisition items');
            return { record, title, closing, supplierIds, minimum, issues, itemsReady, override };
          });
          const readyRows = reviewedRows.filter((row) => row.issues.length === 0);
          const allRowsReady = reviewedRows.length > 0 && readyRows.length === reviewedRows.length;
          const eatDate = (value: string) => {
            const date = new Date(value);
            return Number.isNaN(date.getTime()) ? 'Not set' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kampala' }).format(date);
          };
          const updateOverride = (id: number, update: BatchRfqOverride) => setBatchRfqOverrides((current) => ({ ...current, [id]: { ...current[id], ...update } }));
          return <section className="rounded-xl border border-line bg-panel p-4 sm:p-5" aria-labelledby="batch-review-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 id="batch-review-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">3</span>RFQs to be created <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-muted">{reviewedRows.length}</span></h2><p className="mb-0 mt-2 text-xs text-muted">Check each title, closing date and supplier list. Override a setting only where this RFQ differs.</p></div>
              <div className="flex gap-2 text-xs"><span className="rounded-full bg-emerald-100 px-3 py-1.5 font-semibold text-emerald-800">Ready {readyRows.length}</span><span className="rounded-full bg-amber-100 px-3 py-1.5 font-semibold text-amber-800">Needs attention {reviewedRows.length - readyRows.length}</span></div>
            </div>
            <div className="mt-4 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[850px] border-collapse text-left text-xs">
                <thead className="bg-table text-[10px] uppercase tracking-wide text-muted"><tr>{['#', 'RFQ title', 'Requisition', 'Closing (EAT)', 'Suppliers', 'Status', 'Action'].map((heading) => <th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {reviewedRows.map((row, index) => {
                    const isOverridden = Boolean(row.override.closingAt || row.override.supplierIds);
                    const supplierSource = row.override.supplierIds ? 'Custom' : batchSupplierMode === 'same' ? 'Shared' : 'Pool';
                    return <Fragment key={row.record.id}>
                      <tr className="align-middle">
                        <td className="px-3 py-2.5 text-muted">{index + 1}</td>
                        <td className="min-w-[220px] px-3 py-2.5"><label className="sr-only" htmlFor={`batch-rfq-title-${row.record.id}`}>RFQ {index + 1} title</label><input id={`batch-rfq-title-${row.record.id}`} className="w-full rounded-md border border-line bg-panel px-2.5 py-2 text-xs text-content" maxLength={150} value={row.title} onChange={(event) => setBatchRfqTitles((current) => ({ ...current, [row.record.id]: event.target.value }))} /></td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-content">{requestCode(row.record.id)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-content">{row.closing ? eatDate(row.closing) : 'Not set'}<span className="mt-0.5 block text-[10px] text-muted">{row.override.closingAt ? 'Overridden' : 'Shared'}</span></td>
                        <td className="px-3 py-2.5 text-content">{row.supplierIds.length}<span className="mt-0.5 block text-[10px] text-muted">{supplierSource}</span></td>
                        <td className="px-3 py-2.5">{row.issues.length === 0 ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">Ready</span> : <span className="inline-block max-w-28 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold leading-4 text-amber-800">{row.issues.find((issue) => issue.startsWith('Needs')) ?? 'Needs attention'}</span>}</td>
                        <td className="px-3 py-2.5"><button type="button" onClick={() => setEditingBatchRfqId((current) => current === row.record.id ? null : row.record.id)} className="font-semibold text-[#4b2ac7] underline">{isOverridden ? 'Edit' : 'Override'}</button></td>
                      </tr>
                      {editingBatchRfqId === row.record.id && <tr className="bg-surface/60"><td colSpan={7} className="px-4 py-4">
                        <div className="grid gap-4 lg:grid-cols-[minmax(190px,0.7fr)_minmax(0,1.3fr)]">
                          <div><label htmlFor={`batch-override-date-${row.record.id}`} className="mb-2 block text-xs font-semibold text-content">Closing date and time (EAT)</label><input id={`batch-override-date-${row.record.id}`} className={inputClassName} type="datetime-local" min={localDateTimeMin()} value={row.override.closingAt ?? batchClosingAt} onChange={(event) => updateOverride(row.record.id, { closingAt: event.target.value })} /><button type="button" onClick={() => setBatchRfqOverrides((current) => { const next = { ...current }; if (next[row.record.id]) { const { closingAt: _closing, ...rest } = next[row.record.id]; if (Object.keys(rest).length) next[row.record.id] = rest; else delete next[row.record.id]; } return next; })} className="mt-2 text-[10px] font-semibold text-[#4b2ac7] underline">Use shared closing date</button></div>
                          <fieldset className="border-0 p-0"><legend className="mb-2 text-xs font-semibold text-content">Suppliers for {requestCode(row.record.id)}</legend><div className="grid max-h-44 gap-1 overflow-y-auto rounded-lg border border-line bg-panel p-2 sm:grid-cols-2">{suppliersLoading && <p className="m-0 p-2 text-xs text-muted">Loading suppliers…</p>}{!suppliersLoading && suppliersError && <p className="m-0 p-2 text-xs text-red-600">{suppliersError}</p>}{!suppliersLoading && !suppliersError && suppliers.map((supplier) => { const chosen = row.supplierIds.includes(supplier.id); return <label key={supplier.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-content hover:bg-surface"><input type="checkbox" className="size-4 accent-[#704cf3]" checked={chosen} onChange={(event) => { const currentIds = row.override.supplierIds ?? batchSupplierIds; const supplierIds = event.target.checked ? [...new Set([...currentIds, supplier.id])] : currentIds.filter((id) => id !== supplier.id); updateOverride(row.record.id, { supplierIds }); }} /><span>{supplier.name}</span></label>; })}</div><button type="button" onClick={() => setBatchRfqOverrides((current) => { const next = { ...current }; if (next[row.record.id]) { const { supplierIds: _suppliers, ...rest } = next[row.record.id]; if (Object.keys(rest).length) next[row.record.id] = rest; else delete next[row.record.id]; } return next; })} className="mt-2 text-[10px] font-semibold text-[#4b2ac7] underline">Use shared supplier list</button></fieldset>
                        </div>
                        <div className="mt-3 flex justify-end"><button type="button" onClick={() => setEditingBatchRfqId(null)} className="rounded-md bg-[#704cf3] px-3 py-1.5 text-[10px] font-semibold text-white">Done</button></div>
                      </td></tr>}
                    </Fragment>;
                  })}
                  {!reviewedRows.length && <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-muted">Select requisitions in Step 1 to review RFQs here.</td></tr>}
                </tbody>
              </table>
            </div>
            {status && <p className="mb-0 mt-3 text-sm text-amber-800" role="status" aria-live="polite">{status}</p>}
            <div className="mt-4 flex flex-wrap justify-between gap-3"><button type="button" onClick={() => { setStatus(''); setMultipleRfqStep(2); }} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-semibold text-content hover:bg-surface">Back to shared settings</button><button type="button" onClick={() => setStatus(!reviewedRows.length ? 'Select at least two eligible requisitions in Step 1 before sending.' : !allRowsReady ? 'Resolve the readiness issues shown for each RFQ before sending.' : 'RFQ publishing and supplier invitations are not connected to the backend yet. No RFQs have been sent.')} className="rounded-lg bg-[#704cf3] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5d3de0]">Send ready RFQs</button></div>
          </section>;
        })()}
      </DashboardPageLayout>
    );
  }

  if (pageView === 'form' && (sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp')) {
    const readiness = [
      ['Approved requisition linked', linkedRequisition?.status === 'APPROVED'],
      ['Title (10+ characters)', rfqTitle.trim().length >= 10],
      ['Closing date in the future', Boolean(closingAt && !Number.isNaN(new Date(closingAt).getTime()) && new Date(closingAt) > new Date())],
      ['Delivery location', Boolean(rfqDeliveryLocation.trim())],
      ['Items complete', Boolean(rfqItems.length && rfqItems.every((item) => item.description.trim() && Number(item.quantity) > 0 && Number.isFinite(Number(item.quantity))))],
      ['Scope described', rfqDescription.trim().length > 0],
      ['At least 3 suppliers invited', selectedSuppliers.length >= 3],
    ] as const;
    const readyCount = readiness.filter(([, ready]) => ready).length;
    return (
      <DashboardPageLayout
        eyebrow="Sourcing / RFQs / New"
        title="Create RFQ"
        description="Ask suppliers to price the same items, on the same terms, by one deadline."
        controls={<><span className="rounded-full border border-line bg-panel px-3 py-2 text-xs font-semibold text-muted">RFQ number assigned on save</span><span className="rounded-full bg-[#efeaff] px-3 py-2 text-xs font-semibold text-[#4b2ac7]">Draft</span><button type="button" onClick={() => onViewDrafts(sourcingRoute === 'rfp' ? 'RFP' : 'RFQ')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Drafts</button><button type="button" onClick={() => setPageView('overview')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Sourcing Overview</button></>}
      >
        <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-count-heading">
          <h2 id="rfq-count-heading" className="m-0 text-base font-bold text-content">How many RFQs are you sending?</h2>
          <div className="mt-3 inline-flex flex-wrap gap-1 rounded-xl bg-surface p-1">
            <button type="button" aria-pressed={rfqBatchMode !== 'multiple'} onClick={() => setRfqBatchMode('single')} className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${rfqBatchMode !== 'multiple' ? 'bg-panel text-[#4b2ac7] shadow-sm' : 'text-content hover:bg-panel/70'}`}>Single RFQ</button>
            <button type="button" aria-pressed={rfqBatchMode === 'multiple'} onClick={() => setRfqBatchMode('multiple')} className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${rfqBatchMode === 'multiple' ? 'bg-panel text-[#4b2ac7] shadow-sm' : 'text-content hover:bg-panel/70'}`}>Multiple RFQs · send 2 or more at once</button>
          </div>
          <p className="mb-0 mt-2 text-xs text-muted">Multiple RFQs lets you pick several approved requisitions and publish them together. Each one still becomes its own RFQ with its own number.</p>
        </section>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(270px,0.75fr)]">
          <div className="space-y-4">
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-requisition-heading">
            <h2 id="rfq-requisition-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">1</span>Requisition</h2>
            <label htmlFor="rfq-requisition-stage1" className="mb-2 mt-4 block text-sm font-semibold text-content">Approved requisition <span className="text-red-600">*</span></label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="rfq-requisition-stage1" className={inputClassName} value={requisition} onChange={(event) => { setRequisition(event.target.value); setLinkedRequisition(null); setRfqItems([]); setRfqPreviewReady(false); }} placeholder="e.g. REQ-2418" aria-invalid={Boolean(errors.rfqRequisition)} aria-describedby={errors.rfqRequisition ? 'rfq-requisition-stage1-error' : undefined} />
              <button type="button" disabled={busy || rulesLoading || Boolean(rulesError)} onClick={() => void lookupRfqRequisition()} className="shrink-0 rounded-lg bg-[#efeaff] px-4 py-2.5 text-sm font-semibold text-[#4b2ac7] hover:bg-[#e3dbff] disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Looking up…' : 'Look up'}</button>
            </div>
            {errors.rfqRequisition && <p id="rfq-requisition-stage1-error" className="mb-0 mt-1 text-xs text-red-600" role="alert">{errors.rfqRequisition}</p>}
            {linkedRequisition && <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-lg bg-[#efeaff] p-3 text-sm"><div><p className="m-0 font-bold text-content">{requestCode(linkedRequisition.id)} · {linkedRequisition.department_name || linkedRequisition.campus || linkedRequisition.category || 'Approved requisition'}</p><p className="mb-0 mt-1 text-xs text-muted">Owner: {linkedRequisition.requester_name || 'Not recorded'} · Budget available: {linkedRequisition.department_budget?.available ? `USh ${Number(linkedRequisition.department_budget.available).toLocaleString()}` : 'Not recorded'}</p></div><button type="button" className="text-xs font-semibold text-[#4b2ac7] underline" onClick={() => { setLinkedRequisition(null); setRequisition(''); setRfqItems([]); }}>Change</button></div>}
            <p className="mb-0 mt-2 text-xs text-muted">Title, scope and items fill in automatically from the requisition.</p>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-details-heading">
            <h2 id="rfq-details-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">2</span>RFQ details</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="rfq-title-details" className="mb-2 block text-sm font-semibold text-content">RFQ title <span className="text-red-600">*</span></label>
                <input id="rfq-title-details" className={inputClassName} maxLength={150} value={rfqTitle} onChange={(event) => { setRfqTitle(event.target.value); setRfqPreviewReady(false); }} placeholder="e.g. Supply of 20 ICT laptops" aria-invalid={Boolean(errors.rfqTitle)} />
                <p className="mb-0 mt-1 text-xs text-muted">Short and specific. Suppliers will see this. {rfqTitle.length}/150</p>
                {errors.rfqTitle && <p className="mb-0 mt-1 text-xs text-red-600" role="alert">{errors.rfqTitle}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="rfq-closing-details" className="mb-2 block text-sm font-semibold text-content">Closing date and time (EAT) <span className="text-red-600">*</span></label>
                  <input id="rfq-closing-details" className={inputClassName} type="datetime-local" min={localDateTimeMin()} value={closingAt} onChange={(event) => { setClosingAt(event.target.value); setRfqPreviewReady(false); }} aria-invalid={Boolean(errors.closingAt)} />
                  {errors.closingAt && <p className="mb-0 mt-1 text-xs text-red-600" role="alert">{errors.closingAt}</p>}
                </div>
                <div>
                  <label htmlFor="rfq-delivery-location" className="mb-2 block text-sm font-semibold text-content">Delivery location <span className="text-red-600">*</span></label>
                  <input id="rfq-delivery-location" className={inputClassName} value={rfqDeliveryLocation} onChange={(event) => setRfqDeliveryLocation(event.target.value)} placeholder="e.g. Head office, Kampala" />
                </div>
                <div>
                  <label htmlFor="rfq-delivery-days" className="mb-2 block text-sm font-semibold text-content">Delivery within (days) <span className="text-red-600">*</span></label>
                  <input id="rfq-delivery-days" className={inputClassName} type="number" min="1" step="1" value={rfqDeliveryDays} onChange={(event) => setRfqDeliveryDays(event.target.value)} />
                </div>
                <div>
                  <label htmlFor="rfq-validity-days" className="mb-2 block text-sm font-semibold text-content">Quotation valid for (days) <span className="text-red-600">*</span></label>
                  <input id="rfq-validity-days" className={inputClassName} type="number" min="1" step="1" value={rfqQuotationValidityDays} onChange={(event) => setRfqQuotationValidityDays(event.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="rfq-payment-terms" className="mb-2 block text-sm font-semibold text-content">Payment terms</label>
                <input id="rfq-payment-terms" className={inputClassName} value={rfqPaymentTerms} onChange={(event) => setRfqPaymentTerms(event.target.value)} placeholder="e.g. 30 days after delivery and invoice" />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-items-heading">
            <h2 id="rfq-items-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">3</span>Items to quote</h2>
            <p className="mb-0 mt-2 text-xs text-muted">Every supplier prices these same lines, so quotations can be compared. Suppliers never see your budget.</p>
            <div className="mt-4 space-y-2">
              {rfqItems.map((item, index) => {
                const updateItem = (field: keyof Omit<RfqQuoteItem, 'id'>, value: string) => {
                  setRfqItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, [field]: value } : entry));
                };
                return (
                  <div key={item.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1.8fr)_minmax(72px,0.45fr)_minmax(82px,0.6fr)_minmax(0,1.45fr)_32px]">
                    <div>
                      {index === 0 && <label htmlFor={`rfq-item-description-${item.id}`} className="mb-1 block text-xs font-semibold text-content">Description <span className="text-red-600">*</span></label>}
                      <input id={`rfq-item-description-${item.id}`} className={inputClassName} value={item.description} onChange={(event) => updateItem('description', event.target.value)} placeholder="Item description" aria-label={`Item ${index + 1} description`} />
                    </div>
                    <div>
                      {index === 0 && <label htmlFor={`rfq-item-quantity-${item.id}`} className="mb-1 block text-xs font-semibold text-content">Qty <span className="text-red-600">*</span></label>}
                      <input id={`rfq-item-quantity-${item.id}`} className={inputClassName} type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem('quantity', event.target.value)} placeholder="Qty" aria-label={`Item ${index + 1} quantity`} />
                    </div>
                    <div>
                      {index === 0 && <label htmlFor={`rfq-item-unit-${item.id}`} className="mb-1 block text-xs font-semibold text-content">Unit</label>}
                      <input id={`rfq-item-unit-${item.id}`} className={inputClassName} value={item.unit} onChange={(event) => updateItem('unit', event.target.value)} placeholder="Each" aria-label={`Item ${index + 1} unit`} />
                    </div>
                    <div>
                      {index === 0 && <label htmlFor={`rfq-item-specification-${item.id}`} className="mb-1 block text-xs font-semibold text-content">Specification</label>}
                      <input id={`rfq-item-specification-${item.id}`} className={inputClassName} value={item.specification} onChange={(event) => updateItem('specification', event.target.value)} placeholder="Add specifications" aria-label={`Item ${index + 1} specification`} />
                    </div>
                    <button type="button" className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface hover:text-content" onClick={() => setRfqItems((current) => current.filter((entry) => entry.id !== item.id))} aria-label={`Remove item ${index + 1}`}>×</button>
                  </div>
                );
              })}
              <button type="button" className="rounded-lg bg-[#efeaff] px-4 py-2.5 text-sm font-semibold text-[#4b2ac7] hover:bg-[#e3dbff]" onClick={() => setRfqItems((current) => [...current, { id: `new-${Date.now()}-${Math.random().toString(36).slice(2)}`, description: '', quantity: '', unit: 'Each', specification: '' }])}>+ Add item</button>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-scope-heading">
            <h2 id="rfq-scope-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">4</span>Scope and requirements</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="rfq-scope-description" className="mb-2 block text-sm font-semibold text-content">Scope / description <span className="text-red-600">*</span></label>
                <textarea id="rfq-scope-description" className={`${inputClassName} min-h-24 resize-y`} value={rfqDescription} onChange={(event) => { setRfqDescription(event.target.value); setRfqPreviewReady(false); }} placeholder="Describe the goods or services, quantities, delivery location, and required outcomes." aria-invalid={Boolean(errors.rfqDescription)} />
                {errors.rfqDescription && <p className="mb-0 mt-1 text-xs text-red-600" role="alert">{errors.rfqDescription}</p>}
              </div>
              <div>
                <label htmlFor="rfq-technical-specifications" className="mb-2 block text-sm font-semibold text-content">Technical specifications <span className="font-normal text-muted">(optional)</span></label>
                <textarea id="rfq-technical-specifications" className={`${inputClassName} min-h-24 resize-y`} value={rfqSpecifications} onChange={(event) => { setRfqSpecifications(event.target.value); setRfqPreviewReady(false); }} placeholder="Standards, warranty, compliance or sample requirements." />
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-content">Attachments <span className="font-normal text-muted">(optional)</span></p>
                <label htmlFor="rfq-attachments" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addRfqAttachments(event.dataTransfer.files); }} className="flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-line px-4 py-4 text-center text-sm text-muted transition-colors hover:border-[#704cf3] hover:bg-surface sm:flex-row sm:gap-1">
                  <span>Drag files here or <span className="text-[#4b2ac7] underline">browse</span>. Specifications, drawings, sample forms.</span>
                  <input id="rfq-attachments" className="sr-only" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => { if (event.target.files?.length) addRfqAttachments(event.target.files); event.currentTarget.value = ''; }} />
                </label>
                <p className="mb-0 mt-1 text-xs text-muted">PDF, JPG, or PNG · maximum 10 MB per file.</p>
                {rfqAttachmentError && <p className="mb-0 mt-1 text-xs text-red-600" role="alert">{rfqAttachmentError}</p>}
                {rfqAttachments.length > 0 && <ul className="mb-0 mt-2 space-y-1 p-0 text-xs text-content">{rfqAttachments.map((file, index) => <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center justify-between gap-3 rounded-md bg-surface px-3 py-2"><span className="truncate">{file.name}</span><button type="button" className="shrink-0 font-semibold text-[#4b2ac7] underline" onClick={() => setRfqAttachments((current) => current.filter((_, fileIndex) => fileIndex !== index))} aria-label={`Remove ${file.name}`}>Remove</button></li>)}</ul>}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-suppliers-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rfq-suppliers-heading" className="m-0 flex items-center gap-3 text-base font-bold text-content"><span className="grid size-7 place-items-center rounded-full bg-[#efeaff] text-xs font-bold text-[#4b2ac7]">5</span>Invite suppliers</h2>
              <span className="text-xs text-muted">{selectedSuppliers.length} selected</span>
            </div>
            <label htmlFor="rfq-supplier-search" className="mb-2 mt-4 block text-sm font-semibold text-content">Search suppliers</label>
            <div className="relative">
              <LuSearch size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input id="rfq-supplier-search" className={`${inputClassName} pl-9`} type="search" value={rfqSupplierSearch} onChange={(event) => setRfqSupplierSearch(event.target.value)} placeholder="Search suppliers by name" />
            </div>
            <div className="mt-3 overflow-hidden rounded-lg border border-line" aria-label="Active suppliers">
              {suppliersLoading && <p className="m-0 px-4 py-3 text-sm text-muted" role="status">Loading active suppliers…</p>}
              {!suppliersLoading && suppliersError && <p className="m-0 px-4 py-3 text-sm text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>}
              {!suppliersLoading && !suppliersError && visibleRfqSuppliers.map((supplier) => (
                <label key={supplier.id} className="flex cursor-pointer items-center gap-3 border-b border-line px-4 py-3 last:border-b-0 hover:bg-surface">
                  <input type="checkbox" className="size-4 accent-[#704cf3]" checked={selectedSuppliers.includes(supplier.id)} onChange={(event) => { setSelectedSuppliers((current) => event.target.checked ? [...new Set([...current, supplier.id])] : current.filter((id) => id !== supplier.id)); setRfqPreviewReady(false); }} />
                  <span className="min-w-0"><span className="block text-sm font-semibold text-content">{supplier.name}</span><span className="block truncate text-xs text-muted">{supplier.email}</span></span>
                </label>
              ))}
              {!suppliersLoading && !suppliersError && visibleRfqSuppliers.length === 0 && <p className="m-0 px-4 py-3 text-sm text-muted">{suppliers.length ? 'No suppliers match your search.' : 'No active suppliers are available.'}</p>}
            </div>
            {errors.suppliers && <p className="mb-0 mt-2 text-xs text-red-600" role="alert">{errors.suppliers}</p>}
            <p className="mb-0 mt-2 text-xs text-muted">Select at least 3 suppliers to meet the RFQ readiness requirement. Invitations are sent only when the RFQ is published.</p>
          </section>
          </div>

          <aside className="space-y-4" aria-label="RFQ readiness and workflow">
            <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-readiness-heading">
              <div className="flex items-center justify-between gap-2"><h2 id="rfq-readiness-heading" className="m-0 text-base font-bold text-content">Readiness</h2><span className="text-xs font-semibold text-muted">{readyCount}/7</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#704cf3] transition-[width]" style={{ width: `${(readyCount / 7) * 100}%` }} /></div>
              <ul className="mb-0 mt-4 space-y-2.5 p-0 text-sm">
                {readiness.map(([label, ready]) => <li key={label} className={`flex items-start gap-2 ${ready ? 'text-emerald-700' : 'text-muted'}`}><span aria-hidden="true" className="font-bold">{ready ? '✓' : '○'}</span><span>{label}</span></li>)}
              </ul>
            </section>

            <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="rfq-workflow-heading">
              <h2 id="rfq-workflow-heading" className="m-0 text-base font-bold text-content">Workflow</h2>
              <dl className="mb-0 mt-4 space-y-3 text-sm">
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Requisition</dt><dd className="mb-0 mt-1 text-content">{linkedRequisition ? `${requestCode(linkedRequisition.id)} · ${linkedRequisition.department_name || linkedRequisition.campus || 'Department not recorded'}` : 'Link an approved requisition'}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Owner</dt><dd className="mb-0 mt-1 text-content">{linkedRequisition?.requester_name || 'Not recorded'}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Budget available</dt><dd className="mb-0 mt-1 text-content">{linkedRequisition?.department_budget?.available != null ? `USh ${Number(linkedRequisition.department_budget.available).toLocaleString()}` : 'Not recorded'}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase tracking-wide text-muted">Method</dt><dd className="mb-0 mt-1 text-content">{linkedRequisition?.procurement_method_display || 'Request for quotation'}</dd></div>
              </dl>
              <ol className="mb-0 mt-5 space-y-2.5 p-0 text-sm">
                {[
                  { label: 'Requisition approved', state: linkedRequisition?.status === 'APPROVED' ? 'done' : 'pending' },
                  { label: 'Prepare and publish RFQ', state: linkedRequisition?.status === 'APPROVED' ? 'current' : 'pending' },
                  { label: 'Receive and open quotations', state: 'pending' },
                  { label: 'Evaluate and submit to committee', state: 'pending' },
                  { label: 'Award and issue purchase order', state: 'pending' },
                ].map((step) => <li key={step.label} aria-current={step.state === 'current' ? 'step' : undefined} className={`flex items-start gap-2 ${step.state === 'done' ? 'font-semibold text-[#704cf3]' : step.state === 'current' ? 'font-semibold text-[#1888bd]' : 'text-muted'}`}><span aria-hidden="true" className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] ${step.state === 'done' ? 'text-[#704cf3]' : step.state === 'current' ? 'text-[#1888bd]' : 'text-muted'}`}>{step.state === 'done' ? '✓' : step.state === 'current' ? '•' : '○'}</span><span>{step.label}</span></li>)}
              </ol>
            </section>
          </aside>
        </div>
      </DashboardPageLayout>
    );
  }

  return (
    <section className="card detail-card">
      <div className="mb-4 flex justify-end"><button type="button" onClick={() => setPageView('overview')} className="rounded-lg border border-line bg-panel px-4 py-2 text-xs font-semibold text-content hover:bg-surface">Back to Sourcing Overview</button></div>
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="min-w-0">
        <h2>Sourcing route</h2>
        <p className="mt-1">Choose how this purchase will be sourced.</p>
        <div className="mt-6 w-full">
          <label
            htmlFor="sourcing-route"
            className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted"
          >
            Select option
          </label>
          <select
            id="sourcing-route"
            className="w-full rounded-lg border border-line bg-panel px-3 py-3 text-sm text-content"
            value={sourcingRoute}
            onChange={(event) => setSourcingRoute(event.target.value)}
          >
            <option value="open_tender">Open tender</option>
            <option value="restricted_tender">Restricted tender</option>
            <option value="rfq_rfp">Request for quotation</option>
            <option value="rfp">Request for proposal</option>
            <option value="single_source">Single-source procurement</option>
          </select>
          {(sourcingRoute === 'open_tender' || sourcingRoute === 'restricted_tender') && (
            <>
              <div className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm leading-6 text-content">Prepare the tender scope, closing date, documents, and evaluation criteria. Open tenders are available to eligible suppliers; restricted tenders go to selected suppliers.</div>
              {sourcingRoute === 'restricted_tender' && suppliersLoading && <p className="mt-3 text-xs text-muted" role="status">Loading active suppliers…</p>}
              {sourcingRoute === 'restricted_tender' && suppliersError && <p className="mt-3 text-xs text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>}
              <form className="mt-6 space-y-5" noValidate onSubmit={handleValidateTender}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="tender-requisition" label="Approved requisition" error={errors.tenderRequisition}><input id="tender-requisition" className={inputClassName} value={requisition} onChange={(event) => { setRequisition(event.target.value); setLinkedRequisition(null); setTenderPreviewReady(false); }} placeholder="e.g. REQ-2418" aria-invalid={Boolean(errors.tenderRequisition)} aria-describedby={errors.tenderRequisition ? 'tender-requisition-error' : undefined} /></Field>
                  <Field id="tender-title" label="Tender title" error={errors.tenderTitle}><input id="tender-title" className={inputClassName} value={tenderTitle} onChange={(event) => { setTenderTitle(event.target.value); setTenderPreviewReady(false); }} placeholder="e.g. Campus Wi-Fi rollout" aria-invalid={Boolean(errors.tenderTitle)} aria-describedby={errors.tenderTitle ? 'tender-title-error' : undefined} /></Field>
                  <Field id="tender-closing-date" label="Submission closing date and time" error={errors.tenderClosingAt}><input id="tender-closing-date" className={inputClassName} type="datetime-local" min={localDateTimeMin()} value={closingAt} onChange={(event) => { setClosingAt(event.target.value); setTenderPreviewReady(false); }} aria-invalid={Boolean(errors.tenderClosingAt)} aria-describedby={errors.tenderClosingAt ? 'tender-closing-date-error' : undefined} /></Field>
                </div>
                <Field id="tender-description" label="Scope / description" error={errors.tenderDescription}><textarea id="tender-description" className={`${inputClassName} min-h-24 resize-y`} value={tenderDescription} onChange={(event) => { setTenderDescription(event.target.value); setTenderPreviewReady(false); }} placeholder="Describe the goods or services, quantities, delivery location, and required outcomes." aria-invalid={Boolean(errors.tenderDescription)} aria-describedby={errors.tenderDescription ? 'tender-description-error' : undefined} /></Field>
                <Field id="tender-criteria" label="Evaluation criteria" error={errors.tenderCriteria}><textarea id="tender-criteria" className={`${inputClassName} min-h-24 resize-y`} value={tenderCriteria} onChange={(event) => { setTenderCriteria(event.target.value); setTenderPreviewReady(false); }} placeholder="List the criteria that will be used to compare bids, such as technical compliance, delivery, and price." aria-invalid={Boolean(errors.tenderCriteria)} aria-describedby={errors.tenderCriteria ? 'tender-criteria-error' : undefined} /></Field>
                <Field id="tender-document" label="Tender document / specification pack (optional)"><input id="tender-document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="block w-full rounded-lg border border-dashed border-line bg-surface px-3 py-3 text-sm text-content file:mr-3 file:rounded-md file:border-0 file:bg-panel file:px-3 file:py-2 file:text-sm file:font-semibold file:text-content" onChange={(event) => { setTenderDocument(event.target.files?.[0] ?? null); setTenderPreviewReady(false); }} /><p className="mb-0 mt-1 text-xs text-muted">PDF, JPG, or PNG, up to 10 MB.</p>{tenderDocument && <p className="mb-0 mt-1 text-xs text-muted">Selected: {tenderDocument.name}</p>}</Field>
                {sourcingRoute === 'restricted_tender' && <Field id="tender-suppliers" label="Invite selected suppliers" error={errors.tenderSuppliers}><div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-line bg-panel p-2">{suppliers.map((item) => <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-surface"><input type="checkbox" checked={selectedSuppliers.includes(item.id)} onChange={(event) => { setSelectedSuppliers((current) => event.target.checked ? [...new Set([...current, item.id])] : current.filter((id) => id !== item.id)); setTenderPreviewReady(false); }} /><span><span className="block font-semibold text-content">{item.name}</span><span className="block text-xs text-muted">{item.email}</span></span></label>)}</div><p className="mb-0 mt-1 text-xs text-muted">Selected: {selectedSuppliers.length} supplier(s). Invitations are not sent until publishing is connected.</p></Field>}
                <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4"><button type="button" onClick={() => setPageView('overview')} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-content hover:bg-surface">Cancel</button><button type="submit" disabled={busy || (sourcingRoute === 'restricted_tender' && (suppliersLoading || Boolean(suppliersError)))} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-content hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Checking…' : 'Validate details & preview'}</button><button type="button" disabled={!tenderPreviewReady || !linkedRequisition || busy} onClick={() => setStatus('Tender publishing and electronic bid submission are unavailable until the tender service is connected.')} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45">Publish tender</button></div>
                {status && <p className="text-sm text-content" role="status" aria-live="polite">{status}</p>}
                {tenderPreviewReady && linkedRequisition && <section className="rounded-xl border border-blue-500/60 bg-blue-500/5 p-4" aria-label="Tender preview"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-sm font-bold text-content">Tender preview</h3><p className="mb-0 mt-1 text-xs text-muted">Draft preview · not published</p></div><span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">Ready for review</span></div><dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-muted">Title</dt><dd className="mb-0 mt-1 font-semibold text-content">{tenderTitle}</dd></div><div><dt className="text-muted">Requisition</dt><dd className="mb-0 mt-1 font-semibold text-content">{requestCode(linkedRequisition.id)}</dd></div><div><dt className="text-muted">Type</dt><dd className="mb-0 mt-1 font-semibold text-content">{sourcingRoute === 'open_tender' ? 'Open bidding' : 'Restricted'}</dd></div><div><dt className="text-muted">Closing</dt><dd className="mb-0 mt-1 font-semibold text-content">{new Date(closingAt).toLocaleString()}</dd></div></dl><p className="mb-0 mt-3 whitespace-pre-wrap text-xs text-muted">{tenderDescription}</p><p className="mb-0 mt-2 whitespace-pre-wrap text-xs text-muted"><strong className="text-content">Evaluation criteria:</strong> {tenderCriteria}</p>{tenderDocument && <p className="mb-0 mt-2 text-xs text-muted">Document: {tenderDocument.name}</p>}{sourcingRoute === 'restricted_tender' && <p className="mb-0 mt-2 text-xs text-muted">Selected suppliers: {selectedSuppliers.map((id) => suppliers.find((item) => item.id === id)?.name).filter(Boolean).join(', ')}</p>}</section>}
              </form>
            </>
          )}
          {(sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp') && (
            <>
              <div className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm leading-6 text-content">
                Prepare a competitive RFQ/RFP with a clear scope, specifications, selected suppliers, and a closing date. Publishing and electronic responses require the RFQ service.
              </div>
              {suppliersLoading && <p className="mt-3 text-xs text-muted" role="status">Loading active suppliers…</p>}
              {!suppliersLoading && suppliersError && (
                <p className="mt-3 text-xs text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>
              )}
              {!rulesLoading && !rulesError && !rules.some((rule) => rule.procurement_method === 'rfq') && (
                <p className="mt-3 text-xs text-amber-700" role="alert">
                  No active RFQ procurement rule is configured. Ask an administrator to configure
                  the value band before publishing.
                </p>
              )}

              <form className="mt-6 space-y-5" noValidate onSubmit={handlePublishSolicitation}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="rfq-requisition" label="Requisition" error={errors.rfqRequisition}>
                    <input
                      id="rfq-requisition"
                      className={inputClassName}
                      value={requisition}
                      onChange={(event) => { setRequisition(event.target.value); setLinkedRequisition(null); setRfqPreviewReady(false); }}
                      placeholder="e.g. REQ-2418"
                      aria-invalid={Boolean(errors.rfqRequisition)}
                      aria-describedby={errors.rfqRequisition ? 'rfq-requisition-error' : undefined}
                    />
                  </Field>
                  <Field id="rfq-title" label="RFQ/RFP title" error={errors.rfqTitle}>
                    <input id="rfq-title" className={inputClassName} value={rfqTitle} onChange={(event) => { setRfqTitle(event.target.value); setRfqPreviewReady(false); }} placeholder="e.g. Supply of ICT laptops" aria-invalid={Boolean(errors.rfqTitle)} aria-describedby={errors.rfqTitle ? 'rfq-title-error' : undefined} />
                  </Field>
                  <Field id="rfq-type" label="Solicitation type">
                    <select
                      id="rfq-type"
                      className={inputClassName}
                      required
                      value={solicitationType}
                      onChange={(event) => { setSolicitationType(event.target.value as 'RFQ' | 'RFP'); setRfqPreviewReady(false); }}
                    >
                      <option value="RFQ">Request for quotation (RFQ)</option>
                      <option value="RFP">Request for proposal (RFP)</option>
                    </select>
                  </Field>
                  <Field id="rfq-closing-date" label="Closing date and time" error={errors.closingAt}>
                    <input
                      id="rfq-closing-date"
                      className={inputClassName}
                      type="datetime-local"
                      min={localDateTimeMin()}
                      value={closingAt}
                      onChange={(event) => { setClosingAt(event.target.value); setRfqPreviewReady(false); }}
                      aria-invalid={Boolean(errors.closingAt)}
                      aria-describedby={errors.closingAt ? 'rfq-closing-date-error' : undefined}
                    />
                  </Field>
                </div>

                <Field id="rfq-description" label="Scope / description" error={errors.rfqDescription}>
                  <textarea id="rfq-description" className={`${inputClassName} min-h-24 resize-y`} value={rfqDescription} onChange={(event) => { setRfqDescription(event.target.value); setRfqPreviewReady(false); }} placeholder="Describe the goods or services, quantities, delivery location, and required outcomes." aria-invalid={Boolean(errors.rfqDescription)} aria-describedby={errors.rfqDescription ? 'rfq-description-error' : undefined} />
                </Field>
                <Field id="rfq-specifications" label="Technical specifications (optional)">
                  <textarea id="rfq-specifications" className={`${inputClassName} min-h-24 resize-y`} value={rfqSpecifications} onChange={(event) => { setRfqSpecifications(event.target.value); setRfqPreviewReady(false); }} placeholder="Add technical requirements suppliers should use to prepare comparable quotes." />
                </Field>

                <Field id="rfq-suppliers" label="Invite suppliers" error={errors.suppliers}>
                  <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-line bg-panel p-2">
                    {suppliers.map((supplier) => (
                      <label
                        key={supplier.id}
                        className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-surface"
                      >
                        <input
                          type="checkbox"
                          checked={selectedSuppliers.includes(supplier.id)}
                          onChange={(event) => {
                            setRfqPreviewReady(false);
                            setSelectedSuppliers((current) => event.target.checked
                              ? [...new Set([...current, supplier.id])]
                              : current.filter((id) => id !== supplier.id));
                          }}
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold text-content">{supplier.name}</span>
                          <span className="block text-xs text-muted">{supplier.email}</span>
                        </span>
                      </label>
                    ))}
                    {!suppliersLoading && !suppliersError && suppliers.length === 0 && (
                      <p className="px-2 py-3 text-xs text-muted">No active suppliers are available to invite.</p>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Selected: {selectedSuppliers.length} supplier(s).
                  </p>
                </Field>

                <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                  <button type="button" onClick={() => { setPageView('overview'); setStatus(''); }} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-content hover:bg-surface">Cancel</button>
                  <button
                    type="submit"
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={busy || suppliersLoading || Boolean(suppliersError) || rulesLoading || Boolean(rulesError) || !suppliers.length || !rules.some((rule) => rule.procurement_method === 'rfq')}
                  >
                    {busy ? 'Checking…' : 'Validate details & preview'}
                  </button>
                  <button type="button" disabled={!rfqPreviewReady || !linkedRequisition || busy} title={!rfqPreviewReady ? 'Validate the RFQ/RFP details first' : 'Publishing requires the RFQ backend endpoint'} onClick={() => setStatus(`Publishing ${solicitationType} and sending supplier invitations are unavailable until the RFQ publishing endpoint is connected.`)} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"><LuSend size={14} />Publish {solicitationType} &amp; invite suppliers</button>
                </div>
                {status && <p className="text-sm text-content" role="status" aria-live="polite">{status}</p>}
                {rfqPreviewReady && linkedRequisition && <section className="rounded-xl border border-blue-500/60 bg-blue-500/5 p-4" aria-label="RFQ preview"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-sm font-bold text-content">{publishedSolicitationType} preview</h3><p className="mb-0 mt-1 text-xs text-muted">Draft preview · not published or sent</p></div><span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">Ready for review</span></div><dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-muted">Title</dt><dd className="mb-0 mt-1 font-semibold text-content">{rfqTitle}</dd></div><div><dt className="text-muted">Requisition</dt><dd className="mb-0 mt-1 font-semibold text-content">{requestCode(linkedRequisition.id)}</dd></div><div><dt className="text-muted">Closing date</dt><dd className="mb-0 mt-1 font-semibold text-content">{new Date(closingAt).toLocaleString()}</dd></div><div><dt className="text-muted">Selected suppliers</dt><dd className="mb-0 mt-1 font-semibold text-content">{selectedSuppliers.map((id) => suppliers.find((item) => item.id === id)?.name).filter(Boolean).join(', ')}</dd></div></dl><div className="mt-3 border-t border-line pt-3 text-xs"><p className="m-0 font-semibold text-content">Scope</p><p className="mb-0 mt-1 whitespace-pre-wrap text-muted">{rfqDescription}</p>{rfqSpecifications.trim() && <><p className="mb-0 mt-3 font-semibold text-content">Technical specifications</p><p className="mb-0 mt-1 whitespace-pre-wrap text-muted">{rfqSpecifications}</p></>}</div></section>}
              </form>
            </>
          )}
          {sourcingRoute === 'single_source' && (
            <>
              <div
                className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm leading-6 text-content"
                role="status"
              >
                Single-source selection requires a documented justification. This request proceeds
                without an open tender and goes to approval.
              </div>

              {rulesLoading && <p className="mt-3 text-xs text-muted" role="status">Loading procurement rules…</p>}
              {!rulesLoading && rulesError && (
                <p className="mt-3 text-xs text-red-600" role="alert">
                  Procurement rules could not be loaded: {rulesError}
                </p>
              )}
              {!rulesLoading && !rulesError && !rules.some((rule) => ['single_source', 'direct'].includes(rule.procurement_method)) && (
                <p className="mt-3 text-xs text-amber-700" role="alert">
                  No active single-source procurement rule is configured. Ask an administrator to
                  configure the value band before continuing.
                </p>
              )}

              <form className="mt-6 space-y-5" noValidate onSubmit={handleContinue}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="single-source-requisition" label="Requisition" error={errors.requisition}>
                    <input
                      id="single-source-requisition"
                      className={inputClassName}
                      value={requisition}
                      onChange={(event) => { setRequisition(event.target.value); setLinkedRequisition(null); }}
                      placeholder="e.g. REQ-2418"
                      aria-invalid={Boolean(errors.requisition)}
                      aria-describedby={errors.requisition ? 'single-source-requisition-error' : undefined}
                    />
                  </Field>
                  <Field id="single-source-supplier" label="Proposed supplier" error={errors.supplier}>
                    <input
                      id="single-source-supplier"
                      className={inputClassName}
                      value={supplier}
                      onChange={(event) => setSupplier(event.target.value)}
                      placeholder="Supplier name"
                      aria-invalid={Boolean(errors.supplier)}
                      aria-describedby={errors.supplier ? 'single-source-supplier-error' : undefined}
                    />
                  </Field>
                  <Field id="single-source-amount" label="Estimated amount (UGX)" error={errors.amount}>
                    <input
                      id="single-source-amount"
                      className={inputClassName}
                      type="number"
                      min="1"
                      step="1"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="0"
                      aria-invalid={Boolean(errors.amount)}
                      aria-describedby={errors.amount ? 'single-source-amount-error' : undefined}
                    />
                  </Field>
                  <Field id="single-source-reason" label="Reason category" error={errors.reason}>
                    <select
                      id="single-source-reason"
                      className={inputClassName}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      aria-invalid={Boolean(errors.reason)}
                      aria-describedby={errors.reason ? 'single-source-reason-error' : undefined}
                    >
                      <option value="">Select a reason</option>
                      <option value="urgent_need">Urgent need</option>
                      <option value="only_suitable_supplier">Only suitable supplier</option>
                      <option value="compatibility">Compatibility with existing solution</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                </div>

                <Field id="single-source-justification" label="Justification" error={errors.justification}>
                  <textarea
                    id="single-source-justification"
                    className={`${inputClassName} min-h-32 resize-y`}
                    value={justification}
                    onChange={(event) => setJustification(event.target.value)}
                    placeholder="Explain why a competitive process is not possible and how the price was checked."
                    aria-invalid={Boolean(errors.justification)}
                    aria-describedby="justification-hint single-source-justification-error"
                  />
                  <p id="justification-hint" className="mt-1 text-xs text-muted">
                    At least 50 characters. {justification.trim().length}/50
                  </p>
                </Field>

                <Field
                  id="single-source-document"
                  label="Supporting documents"
                  error={errors.document || documentError}
                >
                  <input
                    id="single-source-document"
                    className="block w-full rounded-lg border border-dashed border-line bg-surface px-3 py-3 text-sm text-content file:mr-3 file:rounded-md file:border-0 file:bg-panel file:px-3 file:py-2 file:text-sm file:font-semibold file:text-content"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={(event) => handleDocumentChange(event.target.files?.[0])}
                    aria-invalid={Boolean(errors.document || documentError)}
                    aria-describedby="document-hint single-source-document-error"
                  />
                  <p id="document-hint" className="mt-1 text-xs text-muted">
                    Upload a quote, supplier letter, or approval. PDF, JPG, or PNG, up to 10 MB.
                  </p>
                  {document && (
                    <p className="mt-1 text-xs text-muted" aria-live="polite">
                      Selected: {document.name}
                    </p>
                  )}
                </Field>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
                  <button
                    type="button"
                    className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50"
                    disabled={busy || rulesLoading || Boolean(rulesError)}
                    onClick={() => void handleSaveDraft()}
                  >
                    Save draft
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={busy || rulesLoading || Boolean(rulesError) || !rules.some((rule) => ['single_source', 'direct'].includes(rule.procurement_method))}
                  >
                    {busy ? 'Submitting…' : 'Continue to approval'}
                  </button>
                </div>
                {status && (
                  <p className="text-sm text-content" role="status" aria-live="polite">
                    {status}
                  </p>
                )}
              </form>
            </>
          )}
        </div>
        </div>
        <div className="grid content-start gap-3">
          <aside className="rounded-xl border border-line bg-panel p-4" aria-labelledby="workflow-related-heading">
            <div className="flex items-start justify-between gap-3">
              <h3 id="workflow-related-heading" className="m-0 text-base font-bold">Workflow &amp; related items</h3>
              <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-1 text-[10px] font-semibold uppercase text-accent">{workflowStatusLabel}</span>
            </div>
            <dl className="mt-4 grid gap-3 text-sm">
              <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">Owner</dt><dd className="mb-0 mt-1">{linkedRequisition?.requester_name || 'Available after requisition lookup'}</dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">Current step</dt><dd className="mb-0 mt-1">{workflowStep}</dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">Reference</dt><dd className="mb-0 mt-1">{displayedRequisitionId ? `REQ-${displayedRequisitionId}` : 'No requisition selected'}</dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">Budget status</dt><dd className="mb-0 mt-1">{budgetSummary ? (!budgetSummary.has_budget ? 'No budget record' : budgetSummary.exceeds_available ? `Insufficient · ${budgetSummary.available_after_request} after request` : `Available · ${budgetSummary.available_after_request} after request`) : 'Not available on loaded record'}</dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">Next action</dt><dd className="mb-0 mt-1">{workflowNextAction}</dd></div>
            </dl>
            <div className="mt-5 border-t border-line pt-4">
              <h4 className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">Record timeline</h4>
              {linkedRequisition ? (
                <ul className="mb-0 mt-2 grid list-none gap-2 p-0 text-xs text-muted">
                  <li>Created {recordDate(linkedRequisition.created_at)}</li>
                  {linkedRequisition.submitted_at && <li>Submitted {recordDate(linkedRequisition.submitted_at)}</li>}
                  <li>Last updated {recordDate(linkedRequisition.updated_at)}</li>
                </ul>
              ) : <p className="mb-0 mt-2 text-xs text-muted">Load a requisition to view its record dates.</p>}
            </div>
          </aside>
          <section className="min-h-[280px] rounded-xl border-2 border-[#22a8dc] bg-panel p-5" aria-labelledby="sourcing-progress-heading">
            <h3 id="sourcing-progress-heading" className="m-0 text-sm font-bold text-content">Progress &amp; next action</h3>
            <ol className="mb-0 mt-5 grid list-none gap-4 p-0 text-xs">
              <li className="flex gap-2"><span className={linkedRequisition?.status === 'APPROVED' ? 'text-emerald-500' : 'text-muted'}>●</span><span><strong className="block text-content">Requisition approved</strong><span className="text-muted">{linkedRequisition ? linkedRequisition.status === 'APPROVED' ? 'Complete' : linkedRequisition.status_display : 'After requisition lookup'}</span></span></li>
              <li className="flex gap-2"><span className={linkedRequisition?.procurement_rule ? 'text-emerald-500' : 'text-muted'}>●</span><span><strong className="block text-content">Procurement method assigned</strong><span className="text-muted">{linkedRequisition?.procurement_method_display || (sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp' ? 'RFQ / RFP' : sourcingRoute.replace(/_/g, ' '))}</span></span></li>
              <li className="flex gap-2"><span className={rfqPreviewReady || tenderPreviewReady ? 'text-amber-500' : 'text-muted'}>●</span><span><strong className="block text-content">{sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp' ? 'Publish RFQ & invite suppliers' : sourcingRoute === 'single_source' ? 'Submit sourcing justification' : 'Publish tender & invite suppliers'}</strong><span className="text-muted">{rfqPreviewReady || tenderPreviewReady ? 'Validated · awaiting publishing service' : 'Next in progress'}</span></span></li>
              <li className="flex gap-2"><span className="text-muted">○</span><span><strong className="block text-content">{sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp' ? 'Receive & open quotations' : 'Receive & open bids'}</strong><span className="text-muted">After closing date · records not connected</span></span></li>
              <li className="flex gap-2"><span className="text-muted">○</span><span><strong className="block text-content">Submit to committee</strong><span className="text-muted">Procurement Officer</span></span></li>
            </ol>
          </section>
        </div>
        <section className="overflow-hidden rounded-xl border border-line bg-panel xl:col-span-2" aria-labelledby="invited-suppliers-heading">
          <h3 id="invited-suppliers-heading" className="sr-only">Invited suppliers</h3>
          {selectedSuppliers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] border-collapse text-left text-xs"><thead className="bg-table text-muted"><tr>{['Invited supplier', 'Category', 'Invited', 'Viewed', 'Response'].map((label) => <th key={label} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide">{label}</th>)}</tr></thead><tbody>{selectedSuppliers.map((supplierId) => { const selectedSupplier = suppliers.find((entry) => entry.id === supplierId); return <tr key={supplierId} className="border-t border-line text-content"><td className="px-4 py-3 font-semibold">{selectedSupplier?.name ?? 'Supplier'}</td><td className="px-4 py-3 text-muted">Not provided</td><td className="px-4 py-3 text-muted">Not sent</td><td className="px-4 py-3 text-muted">Unavailable</td><td className="px-4 py-3"><span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">Not invited</span></td></tr>; })}</tbody></table></div> : <div className="bg-table px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted">Invited suppliers</div>}
          {!selectedSuppliers.length && <p className="m-0 p-4 text-xs text-muted">No suppliers selected. Choose an RFQ route and select suppliers to see them listed here.</p>}
          {selectedSuppliers.length > 0 && <p className="m-0 border-t border-line px-4 py-3 text-[10px] text-muted">Selected suppliers are not sent an invitation until RFQ publishing is connected.</p>}
        </section>
      </div>
    </section>
  );
}

const inputClassName =
  'w-full rounded-lg border border-line bg-panel px-3 py-3 text-sm text-content placeholder:text-muted';

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-content">
        {label} <span aria-hidden="true" className="text-red-600">*</span>
      </label>
      {children}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
