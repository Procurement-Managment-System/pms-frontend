import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowRight, LuClipboardList, LuFileText, LuPackageCheck, LuSend, LuTriangleAlert } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
type OrderTab = 'Ready for PO' | 'Issued POs';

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

export function PurchaseOrdersPage() {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [supplierLoading, setSupplierLoading] = useState(true);
  const [error, setError] = useState('');
  const [supplierError, setSupplierError] = useState('');
  const [activeTab, setActiveTab] = useState<OrderTab>('Ready for PO');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [notes, setNotes] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi.listAll(controller.signal)
      .then(setRecords)
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Approved requisitions could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    void suppliersApi.listActive(controller.signal)
      .then((items) => setSuppliers(items.filter((item) => item.status === 'ACTIVE')))
      .catch((reason: unknown) => { if (!controller.signal.aborted) setSupplierError(reason instanceof Error ? reason.message : 'Active suppliers could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setSupplierLoading(false); });
    return () => controller.abort();
  }, []);

  const approved = useMemo(() => records.filter((record) => record.status === 'APPROVED'), [records]);
  const ready = useMemo(
    () => approved.filter((record) => Boolean(record.procurement_rule) && record.sourcing_status === 'APPROVED'),
    [approved],
  );
  const selected = ready.find((record) => record.id === selectedId) ?? null;
  const selectedSupplier = suppliers.find((item) => String(item.id) === supplierId) ?? null;
  const total = selected ? requisitionAmount(selected) : null;

  const chooseRequisition = (record: RequisitionRecord) => {
    setSelectedId(record.id);
    setSupplierId('');
    setDeliveryDate('');
    setPaymentTerms('');
    setNotes('');
    setPreviewReady(false);
    setFormError('');
  };

  const preparePreview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    if (!selected) return;
    if (!supplierId) return setFormError('Choose an active supplier for this preview.');
    if (!deliveryDate) return setFormError('Enter the requested delivery date.');
    if (!paymentTerms) return setFormError('Choose payment terms for this preview.');
    setPreviewReady(true);
  };

  return (
    <DashboardPageLayout
      eyebrow="Procurement / Purchase Orders"
      title="Purchase Orders"
      description="Prepare formal orders from approved requisitions and review supplier dispatch details."
      className="procurement-purchase-orders"
    >
      <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100" role="note">
        <div className="flex items-start gap-3"><LuTriangleAlert className="mt-0.5 shrink-0" size={17} aria-hidden="true" /><p className="m-0">The backend does not yet provide PO listing, creation, or supplier-dispatch endpoints. Requisition and supplier data below use existing endpoints; previews are not saved or sent.</p></div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Purchase order summary">
        <SummaryCard icon={<LuClipboardList size={18} />} label="Approved requisitions" value={approved.length} />
        <SummaryCard icon={<LuPackageCheck size={18} />} label="Ready for PO" value={ready.length} />
        <SummaryCard icon={<LuFileText size={18} />} label="Issued POs" value="Unavailable" />
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="po-queue-heading">
          <div className="border-b border-line p-4"><h2 id="po-queue-heading" className="m-0 text-base font-bold">Purchase order queue</h2><p className="mb-0 mt-1 text-xs text-muted">Eligible requests need an approved requisition and sourcing decision.</p></div>
          <div className="flex gap-2 border-b border-line px-4 py-3" role="tablist" aria-label="Purchase order views">
            {(['Ready for PO', 'Issued POs'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${activeTab === tab ? 'bg-accent text-white' : 'bg-surface text-content hover:bg-surface/70'}`}>{tab}{tab === 'Ready for PO' ? ` (${ready.length})` : ''}</button>)}
          </div>
          {activeTab === 'Issued POs' ? (
            <div className="p-8 text-center"><LuSend className="mx-auto text-muted" size={24} aria-hidden="true" /><h3 className="mb-0 mt-3 text-sm font-semibold">Issued orders are not connected</h3><p className="mb-0 mt-1 text-xs text-muted">A backend PO listing endpoint is needed to show sent orders.</p></div>
          ) : loading ? <p className="m-0 p-6 text-sm text-muted" role="status">Loading approved requisitions…</p>
            : error ? <p className="m-0 p-6 text-sm text-rose-700" role="alert">{error}</p>
              : ready.length === 0 ? <div className="p-8 text-center"><LuPackageCheck className="mx-auto text-muted" size={24} aria-hidden="true" /><h3 className="mb-0 mt-3 text-sm font-semibold">No requisitions are ready for a PO</h3><p className="mb-0 mt-1 text-xs text-muted">A requisition must be approved and have an approved procurement decision.</p></div>
                : <div className="overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-left text-xs"><thead className="bg-surface text-muted"><tr>{['Requisition', 'Supplier / method', 'Approved value', ''].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{ready.map((record) => { const amount = requisitionAmount(record); return <tr key={record.id} className="border-t border-line align-top"><td className="px-4 py-3"><div className="font-semibold text-content">{requestCode(record.id)}</div><div className="mt-1 max-w-52 truncate text-muted" title={record.title}>{record.title}</div><div className="mt-1 text-muted">{record.department_name || 'Department not provided'}</div></td><td className="px-4 py-3"><div className="font-medium text-content">{record.proposed_supplier || 'Select supplier for preview'}</div><div className="mt-1 text-muted">{record.procurement_method_display || 'Approved sourcing method'}</div></td><td className="whitespace-nowrap px-4 py-3 font-semibold text-content">{amount == null ? 'Not provided' : money.format(amount)}</td><td className="px-4 py-3"><button type="button" onClick={() => chooseRequisition(record)} className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-[11px] font-semibold text-white hover:opacity-90">Prepare <LuArrowRight size={13} /></button></td></tr>; })}</tbody></table></div>}
        </section>

        <section className="min-w-0 rounded-xl border border-line bg-panel" aria-labelledby="prepare-po-heading">
          <div className="border-b border-line p-4"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Order preparation</p><h2 id="prepare-po-heading" className="m-0 text-base font-bold">{selected ? `Prepare PO · ${requestCode(selected.id)}` : 'Select an approved requisition'}</h2></div>
          {!selected ? <p className="m-0 p-6 text-sm text-muted">Choose a requisition from the queue to review its goods and prepare an order preview.</p> : (
            <form className="grid gap-4 p-4" onSubmit={preparePreview}>
              <div className="rounded-lg bg-surface p-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Approved goods</p><h3 className="m-0 text-sm font-semibold">{selected.title}</h3>{selected.items.length ? <ul className="mb-0 mt-2 grid list-none gap-2 p-0 text-xs">{selected.items.map((item, index) => <li key={item.id} className="flex justify-between gap-3 border-t border-line pt-2"><span>{itemName(selected, index)} <span className="text-muted">× {item.quantity}</span></span><span className="shrink-0 text-muted">{item.line_total != null ? money.format(Number(item.line_total)) : item.unit_price != null ? money.format(Number(item.unit_price) * item.quantity) : 'Price not provided'}</span></li>)}</ul> : <p className="mb-0 mt-2 text-xs text-muted">No line items were returned with this requisition.</p>}<div className="mt-3 flex justify-between border-t border-line pt-3 text-xs font-semibold"><span>Approved requisition value</span><span>{total == null ? 'Not provided' : money.format(total)}</span></div></div>
              {supplierLoading ? <p className="m-0 text-xs text-muted" role="status">Loading active suppliers…</p> : supplierError ? <p className="m-0 text-xs text-rose-700" role="alert">{supplierError}</p> : <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-supplier">Supplier for preview <span className="text-rose-600">*</span><select id="po-supplier" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal" required value={supplierId} onChange={(event) => { setSupplierId(event.target.value); setPreviewReady(false); }}><option value="">Select an active supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={String(supplier.id)}>{supplier.name} · {supplier.email}</option>)}</select></label>}
              <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-date">Requested delivery date <span className="text-rose-600">*</span><input id="po-delivery-date" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal" type="date" required value={deliveryDate} onChange={(event) => { setDeliveryDate(event.target.value); setPreviewReady(false); }} /></label><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-payment-terms">Payment terms <span className="text-rose-600">*</span><select id="po-payment-terms" className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal" required value={paymentTerms} onChange={(event) => { setPaymentTerms(event.target.value); setPreviewReady(false); }}><option value="">Choose terms</option><option value="upon_delivery">Upon delivery</option><option value="net_30">Net 30 days</option><option value="net_60">Net 60 days</option><option value="as_agreed">As agreed in contract</option></select></label></div>
              <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-notes">Order notes<textarea id="po-notes" className="min-h-20 resize-y rounded-lg border border-line bg-panel px-3 py-2 text-xs font-normal" value={notes} onChange={(event) => { setNotes(event.target.value); setPreviewReady(false); }} placeholder="Optional delivery or fulfilment instructions" /></label>
              {formError && <p className="m-0 text-xs text-rose-700" role="alert">{formError}</p>}
              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4"><button type="submit" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Prepare order preview</button><button type="button" disabled title="Purchase order create and dispatch endpoints are not available in the backend." className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white opacity-50"><LuSend size={14} />Generate PO &amp; dispatch</button></div>
              {previewReady && selectedSupplier && <section className="rounded-lg border border-accent/40 bg-accent/5 p-4" aria-live="polite"><div className="flex items-center justify-between gap-3"><h3 className="m-0 text-sm font-bold">Purchase order preview</h3><span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-100">Preview only</span></div><dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2"><div><dt className="text-muted">Supplier</dt><dd className="mb-0 mt-1 font-semibold">{selectedSupplier.name}</dd></div><div><dt className="text-muted">Requested delivery</dt><dd className="mb-0 mt-1 font-semibold">{deliveryDate}</dd></div><div><dt className="text-muted">Payment terms</dt><dd className="mb-0 mt-1 font-semibold">{paymentTerms.replace(/_/g, ' ')}</dd></div><div><dt className="text-muted">Total</dt><dd className="mb-0 mt-1 font-semibold">{total == null ? 'Not provided' : money.format(total)}</dd></div></dl>{notes.trim() && <p className="mb-0 mt-3 border-t border-line pt-3 text-xs text-muted">{notes.trim()}</p>}<p className="mb-0 mt-3 text-xs text-amber-800 dark:text-amber-200">This preview has not been saved, assigned a PO number, or dispatched. Backend support is required to issue it.</p></section>}
            </form>
          )}
        </section>
      </div>
    </DashboardPageLayout>
  );
}

function SummaryCard({ icon, label, value }: { icon: ReactNode; label: string; value: number | string }) {
  return <article className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">{icon}</span><div><p className="m-0 text-xs text-muted">{label}</p><strong className="mt-1 block text-xl text-content">{value}</strong></div></article>;
}