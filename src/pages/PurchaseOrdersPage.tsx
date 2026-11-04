import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowRight, LuClipboardList, LuFileText, LuPackageCheck, LuSearch, LuSend } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
type OrderTab = 'Ready for PO' | 'Issued POs';
const workflowStages = [
  { label: 'Requisition', page: 'Requisitions' },
  { label: 'Method', page: 'Requisitions' },
  { label: 'Sourcing', page: 'Sourcing & RFQs' },
  { label: 'Quotations', page: 'Sourcing & RFQs' },
  { label: 'Evaluation', page: 'Bid Evaluation' },
  { label: 'Committee', page: 'Bid Evaluation' },
  { label: 'Award', page: 'Bid Evaluation' },
  { label: 'PO', page: 'Purchase Orders' },
  { label: 'Delivery', page: 'Deliveries' },
  { label: 'GRN', page: 'Deliveries' },
] as const;

function requisitionAmount(record: RequisitionRecord) {
  if (record.estimated_total != null) {
    const total = Number(record.estimated_total);
    if (Number.isFinite(total)) return total;
  }
  const lines = record.items.map((item) => {
    const unitPrice = Number(item.unit_price ?? item.estimated_unit_cost);
    return Number.isFinite(unitPrice) ? unitPrice * item.quantity : null;
  });
  return lines.length && lines.every((line) => line != null)
    ? lines.reduce<number>((sum, line) => sum + (line ?? 0), 0)
    : null;
}

function itemName(record: RequisitionRecord, index: number) {
  const item = record.items[index];
  return item?.item_name || item?.catalogue_item_name || item?.custom_name || `Item ${index + 1}`;
}

function apiErrorMessage(reason: unknown, fallback: string) {
  if (reason instanceof ApiError && reason.status) return `${reason.message} (HTTP ${reason.status})`;
  return reason instanceof Error ? reason.message : fallback;
}

export function PurchaseOrdersPage({
  navigate,
  createMode = false,
}: {
  navigate: Navigate;
  createMode?: boolean;
}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [supplierLoading, setSupplierLoading] = useState(true);
  const [error, setError] = useState('');
  const [supplierError, setSupplierError] = useState('');
  const [activeTab, setActiveTab] = useState<OrderTab>('Ready for PO');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState('');
  const [awardReference, setAwardReference] = useState('');
  const [approvedBy, setApprovedBy] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const [formError, setFormError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setSupplierLoading(true);
    setError('');
    setSupplierError('');
    void requisitionsApi.listAll(controller.signal)
      .then(setRecords)
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(apiErrorMessage(reason, 'Approved requisitions could not be loaded.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    void suppliersApi.listActive(controller.signal)
      .then((items) => setSuppliers(items.filter((item) => item.status === 'ACTIVE')))
      .catch((reason: unknown) => { if (!controller.signal.aborted) setSupplierError(apiErrorMessage(reason, 'Active suppliers could not be loaded.')); })
      .finally(() => { if (!controller.signal.aborted) setSupplierLoading(false); });
    return () => controller.abort();
  }, [reloadVersion]);

  const retryLoad = () => setReloadVersion((version) => version + 1);

  const approved = useMemo(() => records.filter((record) => record.status === 'APPROVED'), [records]);
  const ready = useMemo(
    () => approved.filter((record) => Boolean(record.procurement_rule) && record.sourcing_status === 'APPROVED'),
    [approved],
  );
  const selected = ready.find((record) => record.id === selectedId) ?? null;
  const selectedSupplier = suppliers.find((item) => String(item.id) === supplierId) ?? null;
  const total = selected ? requisitionAmount(selected) : null;
  const readyTotal = ready.reduce((sum, record) => sum + (requisitionAmount(record) ?? 0), 0);
  const filteredReady = ready.filter((record) => {
    const query = searchTerm.trim().toLowerCase();
    return !query || [requestCode(record.id), record.title, record.proposed_supplier ?? '', record.procurement_method_display ?? '']
      .some((value) => value.toLowerCase().includes(query));
  });

  const chooseRequisition = (record: RequisitionRecord) => {
    setActionNotice('');
    setSelectedId(record.id);
    setSupplierId('');
    setPoNumber(`DRAFT-${requestCode(record.id)}`);
    setPoDate(new Date().toISOString().slice(0, 10));
    setAwardReference('');
    setApprovedBy('');
    setDescription(record.title ?? '');
    setDeliveryDate('');
    setDeliveryTerms('');
    setPaymentTerms('');
    setTotalAmount(requisitionAmount(record)?.toString() ?? '');
    setNotes('');
    setPreviewReady(false);
    setFormError('');
  };

  const preparePreview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    if (!selected) return;
    if (!supplierId) return setFormError('Choose an active supplier for this preview.');
    if (!poNumber.trim()) return setFormError('Enter a purchase order number or draft reference.');
    if (!poDate) return setFormError('Enter the purchase order date.');
    if (!deliveryDate) return setFormError('Enter the requested delivery date.');
    if (!paymentTerms) return setFormError('Choose payment terms for this preview.');
    if (!totalAmount || !Number.isFinite(Number(totalAmount)) || Number(totalAmount) < 0) return setFormError('Enter a valid total amount.');
    setPreviewReady(true);
  };

  return (
    <DashboardPageLayout
      eyebrow={createMode ? 'Home / Purchase Orders / Create Purchase Order' : 'Home / Purchase Orders / Purchase Order Management'}
      title={createMode ? 'Create Purchase Order' : 'Purchase Order Management'}
      description={createMode ? 'Choose an approved requisition to prepare its purchase order.' : 'Prepare purchase orders from approved requisitions and review their progress.'}
      controls={createMode
        ? <button type="button" onClick={() => navigate('Purchase Orders')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Purchase Orders</button>
        : <div className="flex flex-wrap gap-2"><button type="button" onClick={() => navigate('Purchase Order Tracking')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Track POs</button><button type="button" onClick={() => navigate('Create Purchase Order')} className="rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-blue-700">+ Create PO</button></div>}
      className="procurement-purchase-orders"
    >
      <section className="po-workflow flex gap-1.5 overflow-x-auto pb-1" aria-label="Procurement workflow stages">
        {workflowStages.map(({ label, page }) => (
          <button
            key={label}
            type="button"
            aria-current={page === 'Purchase Orders' ? 'step' : undefined}
            onClick={() => navigate(page)}
            className={`shrink-0 rounded-full px-4 py-2 text-[10px] font-semibold transition-colors ${page === 'Purchase Orders' ? 'bg-blue-600 text-white dark:bg-blue-500' : 'bg-table text-muted hover:bg-accent/10 hover:text-accent'}`}
          >
            {label}
          </button>
        ))}
      </section>
      {createMode && !selected && (
        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="select-approved-requisition-heading">
          <div className="border-b border-line p-4">
            <h2 id="select-approved-requisition-heading" className="m-0 text-base font-bold text-content">Select approved goods</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Choose an approved requisition with an approved sourcing decision.</p>
          </div>
          {loading ? <p className="m-0 p-6 text-sm text-muted" role="status">Loading approved requisitions…</p>
            : error ? <div className="flex flex-wrap items-center justify-between gap-3 p-6" role="alert"><p className="m-0 text-sm text-red-700 dark:text-red-300">{error}</p><button type="button" onClick={retryLoad} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Retry</button></div>
              : ready.length === 0 ? <p className="m-0 p-6 text-sm text-muted">No approved goods are ready for purchase order preparation.</p>
                : <div className="divide-y divide-line">{ready.map((record) => (
                  <button key={record.id} type="button" onClick={() => chooseRequisition(record)} className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface">
                    <span><strong className="block text-xs text-content">{requestCode(record.id)} · {record.title}</strong><span className="mt-1 block text-[10px] text-muted">{record.proposed_supplier || 'Choose a supplier'} · {record.procurement_method_display || 'Approved sourcing method'}</span></span>
                    <span className="text-xs font-semibold text-accent">Prepare PO <LuArrowRight className="inline" size={13} /></span>
                  </button>
                ))}</div>}
        </section>
      )}
      {createMode && !selected && <div className="fixed bottom-0 left-[180px] right-0 z-20 flex flex-wrap justify-end gap-2 border-t border-line bg-panel/95 px-6 py-4 shadow-[0_-8px_20px_rgb(15_23_42/0.12)] backdrop-blur max-md:left-0"><button type="button" onClick={() => navigate('Purchase Orders')} className="min-h-10 rounded-lg border border-slate-400 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700">Cancel</button><button type="button" disabled className="min-h-10 cursor-not-allowed rounded-lg border border-blue-300 bg-blue-100 px-4 py-2 text-xs font-bold text-blue-400 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-700" title="Select an approved requisition before saving a draft">Save draft</button></div>}

      {!createMode && actionNotice && !selected && <p className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-content" role="status">{actionNotice}</p>}

      {!createMode && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Purchase order summary">
        <SummaryCard icon={<LuFileText size={18} />} label="POs issued" value="Not connected" detail="PO listing endpoint required" />
        <SummaryCard icon={<LuClipboardList size={18} />} label="Awaiting PO" value={ready.length} detail="Approved and ready" />
        <SummaryCard icon={<LuPackageCheck size={18} />} label="Total value" value={money.format(readyTotal)} detail="Ready requisitions" />
        <SummaryCard icon={<LuPackageCheck size={18} />} label="Fully delivered" value="Not connected" detail="Delivery status unavailable" />
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="po-management-heading">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 id="po-management-heading" className="m-0 text-base font-bold text-content">Purchase order queue</h2><p className="mb-0 mt-1 text-xs text-muted">Approved requisitions with an approved sourcing decision are ready for order preparation.</p></div>
          <label className="relative block w-full sm:max-w-[300px]" htmlFor="po-search"><span className="sr-only">Search purchase order queue</span><LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={15} aria-hidden="true" /><input id="po-search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search by reference, supplier…" className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-xs text-content placeholder:text-muted" /></label>
        </div>
        <div className="flex gap-5 overflow-x-auto border-b border-line px-4" role="tablist" aria-label="Purchase order views">
          {(['Ready for PO', 'Issued POs'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`shrink-0 border-b-2 px-1 py-3 text-xs font-semibold transition-colors ${activeTab === tab ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-300' : 'border-transparent text-muted hover:border-blue-600 hover:bg-blue-50/60 hover:text-blue-700 dark:hover:border-blue-400 dark:hover:bg-blue-950/20 dark:hover:text-blue-300'}`}>{tab}{tab === 'Ready for PO' ? ` (${ready.length})` : ''}</button>)}
        </div>
        {activeTab === 'Issued POs' ? (
          <div className="p-10 text-center"><LuSend className="mx-auto text-muted" size={24} aria-hidden="true" /><h3 className="mb-0 mt-3 text-sm font-semibold text-content">Issued orders are not connected</h3><p className="mb-0 mt-1 text-xs text-muted">Issued PO records will appear when the PO listing endpoint is available.</p></div>
        ) : loading ? <p className="m-0 p-6 text-sm text-muted" role="status">Loading approved requisitions…</p>
          : error ? <div className="flex flex-wrap items-center justify-between gap-3 p-6" role="alert"><p className="m-0 text-sm text-red-700 dark:text-red-300">{error}</p><button type="button" onClick={retryLoad} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Retry</button></div>
            : filteredReady.length === 0 ? <div className="p-10 text-center"><LuPackageCheck className="mx-auto text-muted" size={24} aria-hidden="true" /><h3 className="mb-0 mt-3 text-sm font-semibold text-content">{ready.length === 0 ? 'No requisitions are ready for a PO' : 'No matching requisitions'}</h3><p className="mb-0 mt-1 text-xs text-muted">{ready.length === 0 ? 'A requisition must be approved and have an approved sourcing decision.' : 'Try another reference, supplier, or sourcing method.'}</p></div>
              : <div className="overflow-x-auto"><table className="w-full min-w-[780px] border-collapse text-left text-xs"><thead className="bg-table text-muted"><tr>{['Requisition', 'Supplier', 'Method', 'Value (UGX)', 'Status', 'Action'].map((label) => <th key={label} className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide">{label}</th>)}</tr></thead><tbody>{filteredReady.map((record) => { const amount = requisitionAmount(record); return <tr key={record.id} className="border-t border-line text-content hover:bg-surface/70"><td className="px-4 py-3"><div className="font-semibold">{requestCode(record.id)}</div><div className="mt-1 max-w-56 truncate text-muted" title={record.title}>{record.title}</div></td><td className="px-4 py-3">{record.proposed_supplier || <span className="text-muted">Select supplier</span>}</td><td className="px-4 py-3 text-muted">{record.procurement_method_display || 'Approved sourcing method'}</td><td className="whitespace-nowrap px-4 py-3 font-semibold">{amount == null ? 'Not provided' : money.format(amount)}</td><td className="px-4 py-3"><span className="rounded-full border border-blue-200 bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200">Awaiting PO</span></td><td className="px-4 py-3"><button type="button" onClick={() => chooseRequisition(record)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-blue-700">Prepare <LuArrowRight size={13} /></button></td></tr>; })}</tbody></table></div>}
      </section>

      <p className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-[10px] text-muted" role="note">PO listing, dispatch, and delivery status are not yet connected. The queue uses existing requisition and supplier data; previews are not saved or sent.</p>
      </>}

      {selected && <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="prepare-po-heading">
        <div className="border-b border-line p-4"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Order preparation</p><h2 id="prepare-po-heading" className="m-0 text-base font-bold text-content">Prepare PO · {requestCode(selected.id)}</h2></div>
        <form className="grid gap-4 p-4" onSubmit={preparePreview}>
          <div className="rounded-lg border border-line bg-surface p-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Award summary</p><dl className="grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-muted">Requisition</dt><dd className="mb-0 mt-1 font-semibold text-content">{requestCode(selected.id)}</dd></div><div><dt className="text-muted">Award reference · optional</dt><dd className="mb-0 mt-1"><input aria-label="Award reference" className="h-9 w-full rounded-lg border border-line bg-panel px-3 font-normal text-content" value={awardReference} onChange={(event) => { setAwardReference(event.target.value); setPreviewReady(false); }} placeholder="Enter if available" /></dd></div><div><dt className="text-muted">Approved by · optional</dt><dd className="mb-0 mt-1"><input aria-label="Approved by" className="h-9 w-full rounded-lg border border-line bg-panel px-3 font-normal text-content" value={approvedBy} onChange={(event) => { setApprovedBy(event.target.value); setPreviewReady(false); }} placeholder="Enter approver if available" /></dd></div><div><dt className="text-muted">Award value from requisition</dt><dd className="mb-0 mt-1 font-semibold text-content">{total == null ? 'Not provided' : money.format(total)}</dd></div></dl></div>
          <section className="overflow-hidden rounded-lg border border-line" aria-label="Approved goods in purchase order"><div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-4 bg-table px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted"><span>Item</span><span>Quantity</span><span>Unit price / line total</span></div>{selected.items.length ? selected.items.map((item, index) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-4 border-t border-line px-3 py-3 text-xs text-content"><span>{itemName(selected, index)}</span><span>{item.quantity}</span><span className="text-right">{item.line_total != null ? money.format(Number(item.line_total)) : item.unit_price != null ? money.format(Number(item.unit_price) * item.quantity) : 'Price not provided'}</span></div>) : <p className="m-0 p-3 text-xs text-muted">No approved item details were returned. Add missing values in the description and total fields below.</p>}</section>
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-description">Description<input id="po-description" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" value={description} onChange={(event) => { setDescription(event.target.value); setPreviewReady(false); }} /></label><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-number">PO number / draft reference <span className="text-red-600 dark:text-red-300">*</span><input id="po-number" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" required value={poNumber} onChange={(event) => { setPoNumber(event.target.value); setPreviewReady(false); }} /></label></div>
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-date">PO date <span className="text-red-600 dark:text-red-300">*</span><input id="po-date" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" type="date" required value={poDate} onChange={(event) => { setPoDate(event.target.value); setPreviewReady(false); }} /></label><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-total">Total amount (UGX) <span className="text-red-600 dark:text-red-300">*</span><input id="po-total" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" type="number" min="0" step="1" required value={totalAmount} onChange={(event) => { setTotalAmount(event.target.value); setPreviewReady(false); }} placeholder="Enter amount if missing" /></label></div>
          {supplierLoading ? <p className="m-0 text-xs text-muted" role="status">Loading active suppliers…</p> : supplierError ? <div className="flex flex-wrap items-center gap-3" role="alert"><p className="m-0 text-xs text-red-700 dark:text-red-300">{supplierError}</p><button type="button" onClick={retryLoad} className="rounded-md border border-line px-2.5 py-1.5 text-[10px] font-semibold text-content">Retry</button></div> : <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-supplier">Supplier for preview <span className="text-red-600 dark:text-red-300">*</span><select id="po-supplier" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" required value={supplierId} onChange={(event) => { setSupplierId(event.target.value); setPreviewReady(false); }}><option value="">Select an active supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={String(supplier.id)}>{supplier.name} · {supplier.email}</option>)}</select></label>}
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-date">Requested delivery date <span className="text-red-600 dark:text-red-300">*</span><input id="po-delivery-date" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" type="date" required value={deliveryDate} onChange={(event) => { setDeliveryDate(event.target.value); setPreviewReady(false); }} /></label><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-payment-terms">Payment terms <span className="text-red-600 dark:text-red-300">*</span><select id="po-payment-terms" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" required value={paymentTerms} onChange={(event) => { setPaymentTerms(event.target.value); setPreviewReady(false); }}><option value="">Choose terms</option><option value="upon_delivery">Upon delivery</option><option value="net_30">Net 30 days</option><option value="net_60">Net 60 days</option><option value="as_agreed">As agreed in contract</option></select></label></div>
          <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-terms">Delivery terms<input id="po-delivery-terms" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal text-content" value={deliveryTerms} onChange={(event) => { setDeliveryTerms(event.target.value); setPreviewReady(false); }} placeholder="e.g. DAP — delivered to campus store" /></label>
          <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-notes">Order notes<textarea id="po-notes" className="min-h-20 resize-y rounded-lg border border-line bg-panel px-3 py-2 text-xs font-normal text-content placeholder:text-muted" value={notes} onChange={(event) => { setNotes(event.target.value); setPreviewReady(false); }} placeholder="Optional delivery or fulfilment instructions" /></label>
          {formError && <p className="m-0 text-xs text-red-700 dark:text-red-300" role="alert">{formError}</p>}
          {actionNotice && <p className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-content" role="status">{actionNotice}</p>}
          {previewReady && selectedSupplier && <section className="rounded-lg border border-accent/40 bg-accent/5 p-4" aria-live="polite"><div className="flex items-center justify-between gap-3"><h3 className="m-0 text-sm font-bold text-content">Purchase order preview</h3><span className="rounded-full border border-blue-200 bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200">Preview only</span></div><dl className="mt-3 grid gap-2 text-xs text-content sm:grid-cols-2"><div><dt className="text-muted">PO reference</dt><dd className="mb-0 mt-1 font-semibold">{poNumber}</dd></div><div><dt className="text-muted">PO date</dt><dd className="mb-0 mt-1 font-semibold">{poDate}</dd></div><div><dt className="text-muted">Supplier</dt><dd className="mb-0 mt-1 font-semibold">{selectedSupplier.name}</dd></div><div><dt className="text-muted">Requested delivery</dt><dd className="mb-0 mt-1 font-semibold">{deliveryDate}</dd></div><div><dt className="text-muted">Payment terms</dt><dd className="mb-0 mt-1 font-semibold">{paymentTerms.replace(/_/g, ' ')}</dd></div><div><dt className="text-muted">Total</dt><dd className="mb-0 mt-1 font-semibold">{money.format(Number(totalAmount))}</dd></div></dl>{deliveryTerms.trim() && <p className="mb-0 mt-3 text-xs text-muted">Delivery terms: {deliveryTerms.trim()}</p>}{notes.trim() && <p className="mb-0 mt-3 border-t border-line pt-3 text-xs text-muted">{notes.trim()}</p>}<p className="mb-0 mt-3 text-xs text-muted">This preview has not been saved, assigned an official PO number, or dispatched.</p></section>}
          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-2 border-t border-line bg-panel/95 px-4 py-3 shadow-[0_-8px_20px_rgb(15_23_42/0.08)] backdrop-blur"><button type="button" onClick={() => navigate('Purchase Orders')} className="min-h-10 rounded-lg border border-slate-400 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700">Cancel</button><button type="button" onClick={() => setActionNotice('Draft fields are kept while this screen is open. Drafts cannot be saved permanently until draft storage is connected.')} className="min-h-10 rounded-lg border border-blue-700 bg-blue-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-800 dark:border-blue-400 dark:bg-blue-500 dark:hover:bg-blue-600">Save draft</button><button type="submit" className="min-h-10 rounded-lg border border-blue-700 bg-white px-4 py-2 text-xs font-bold text-blue-800 transition-colors hover:bg-blue-50 dark:border-blue-400 dark:bg-slate-800 dark:text-blue-200 dark:hover:bg-slate-700">Prepare order preview</button><button type="button" onClick={() => setActionNotice('Purchase order creation and dispatch are unavailable until the PO backend endpoints are connected.')} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-blue-700 bg-blue-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-800 dark:border-blue-400 dark:bg-blue-500 dark:hover:bg-blue-600"><LuSend size={14} />Generate PO &amp; dispatch</button></div>
        </form>
      </section>}
    </DashboardPageLayout>
  );
}

function SummaryCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: number | string; detail: string }) {
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">{icon}</span><div className="min-w-0"><p className="m-0 text-xs text-muted">{label}</p><strong className="mt-1 block truncate text-xl text-content">{value}</strong><small className="mt-1 block text-[10px] text-muted">{detail}</small></div></article>;
}
