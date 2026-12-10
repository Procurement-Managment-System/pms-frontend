import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowRight, LuClipboardList, LuFileText, LuPackageCheck, LuSearch, LuSend } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi, type SupplierQuoteRecord } from '../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { Badge, Button, Input, Select, Textarea } from '../design-system/ui/index.ts';
import { DataTable } from '../components/data/index.ts';
import { PurchaseOrderSigningPanel } from '../components/procurement/PurchaseOrderSigningPanel.tsx';
import { PurchaseOrderDispatchPanel } from '../components/procurement/PurchaseOrderDispatchPanel.tsx';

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

function apiErrorMessage(reason: unknown, fallback: string) {
  if (reason instanceof ApiError && reason.status) return reason.message;
  return reason instanceof Error ? reason.message : fallback;
}

export function PurchaseOrdersPage({
  navigate,
  createMode = false,
  initialRequisitionId = null,
  onInitialRequisitionHandled,
}: {
  navigate: Navigate;
  createMode?: boolean;
  initialRequisitionId?: number | null;
  onInitialRequisitionHandled?: () => void;
}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [supplierLoading, setSupplierLoading] = useState(true);
  const [error, setError] = useState('');
  const [supplierError, setSupplierError] = useState('');
  const [ordersError, setOrdersError] = useState('');
  const [quotes, setQuotes] = useState<SupplierQuoteRecord[]>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
  const quoteRequest = useRef<AbortController | null>(null);
  useEffect(() => () => quoteRequest.current?.abort(), []);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [quotesError, setQuotesError] = useState('');
  const [activeTab, setActiveTab] = useState<OrderTab>('Ready for PO');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [linePrices, setLinePrices] = useState<Record<number, string>>({});
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [description, setDescription] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [notes, setNotes] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<PurchaseOrderRecord | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [dispatchingId, setDispatchingId] = useState<number | null>(null);
  const [formError, setFormError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi.listApproved(controller.signal)
      .then(setRecords)
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(apiErrorMessage(reason, 'Approved requisitions could not be loaded.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    void suppliersApi.listActive(controller.signal)
      .then((items) => setSuppliers(items.filter((item) => item.status === 'ACTIVE')))
      .catch((reason: unknown) => { if (!controller.signal.aborted) setSupplierError(apiErrorMessage(reason, 'Active suppliers could not be loaded.')); })
      .finally(() => { if (!controller.signal.aborted) setSupplierLoading(false); });
    void purchaseOrdersApi.list(controller.signal)
      .then(setOrders)
      .catch((reason: unknown) => { if (!controller.signal.aborted) setOrdersError(apiErrorMessage(reason, 'Purchase orders could not be loaded.')); });
    return () => controller.abort();
  }, [reloadVersion]);

  const retryLoad = () => { setLoading(true); setSupplierLoading(true); setError(''); setSupplierError(''); setOrdersError(''); setReloadVersion((version) => version + 1); };

  const approved = useMemo(() => records.filter((record) => record.status === 'APPROVED'), [records]);
  const ready = useMemo(
    () => approved.filter((record) => (
      ['goods', 'services', 'mixed'].includes(record.request_type)
      && !record.purchase_order
      && !orders.some((order) => order.requisition === record.id)
      && (record.procurement_method === 'single_source'
        ? Boolean(record.single_source_purchase)
        : Boolean(record.purchase_order_award))
    )),
    [approved, orders],
  );
  const selectedRecord = ready.find((record) => record.id === selectedId);
  const selected = selectedRecord && selectedRecord.request_type === 'mixed'
    ? { ...selectedRecord, items: selectedRecord.items.filter((item) => item.item_type === 'goods') }
    : selectedRecord ?? null;
  const selectedQuote = quotes.find((quote) => quote.id === selectedQuoteId) ?? null;
  const awardedAmount = selected?.purchase_order_award?.requisition_quote_amount ?? selectedQuote?.amount;
  const awardSupplierId = selectedQuote ? selected?.purchase_order_award?.supplier_id : undefined;
  const selectedSupplier = awardSupplierId != null
    ? suppliers.find((item) => item.id === awardSupplierId)
    : selectedQuote
      ? suppliers.find((item) => item.name === selectedQuote.supplier_name)
      : suppliers.find((item) => String(item.id) === supplierId);
  const total = selected ? requisitionAmount(selected) : null;
  const issuedTotal = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const computedTotal = selected ? selected.items.reduce((sum, item) => sum + (Number(linePrices[item.id]) || 0) * item.quantity, 0) : 0;
  const filteredReady = ready.filter((record) => {
    const query = searchTerm.trim().toLowerCase();
    return !query || [requestCode(record.id), record.title, record.proposed_supplier ?? '', record.procurement_method_display ?? '']
      .some((value) => value.toLowerCase().includes(query));
  });

  const chooseRequisition = async (record: RequisitionRecord) => {
    quoteRequest.current?.abort();
    const controller = new AbortController();
    quoteRequest.current = controller;
    setQuotesLoading(false);
    setActionNotice('');
    setSelectedId(record.id);
    setCreatedOrder(null);
    setQuotes([]);
    setSelectedQuoteId(null);
    setQuotesError('');
    setSupplierId(record.single_source_purchase?.supplier ? String(record.single_source_purchase.supplier) : '');
    setLinePrices(record.procurement_method === 'single_source'
      ? Object.fromEntries(record.items.map((item) => [item.id, String(item.unit_price ?? item.estimated_unit_cost ?? '')]))
      : record.purchase_order_award?.line_prices ?? {});
    setDeliveryAddress('');
    setDescription(record.title ?? '');
    setDeliveryDate('');
    setDeliveryTerms('');
    setPaymentTerms('');
    setNotes('');
    setPreviewReady(false);
    setFormError('');
    if (record.procurement_method === 'single_source') return;
    setQuotesLoading(true);
    try {
      if (!record.purchase_order_award) { setQuotesError('A finalized award is required before an order can be generated.'); return; }
      const supplierQuotes = await evaluationsApi.listQuotes(record.purchase_order_award.solicitation_id, controller.signal);
      if (controller.signal.aborted) return;
      const awarded = supplierQuotes.filter((quote) => quote.status === 'AWARDED' && quote.id === record.purchase_order_award?.winning_quote_id);
      setQuotes(awarded);
      if (awarded.length) {
        setSelectedQuoteId(awarded[0].id);
        setDeliveryDate(awarded[0].delivery_date ?? '');
        setDeliveryTerms(awarded[0].delivery_terms ?? '');
        setPaymentTerms(awarded[0].payment_terms ?? '');
      } else setQuotesError('No awarded supplier quote is available. Complete and record an award before generating the purchase order.');
    } catch (reason) {
      if (!controller.signal.aborted) setQuotesError(apiErrorMessage(reason, 'The closed solicitation and awarded supplier quote could not be loaded.'));
    } finally {
      if (!controller.signal.aborted) setQuotesLoading(false);
    }
  };

  useEffect(() => {
    if (loading || error || initialRequisitionId === null) return;
    const requisition = ready.find((record) => record.id === initialRequisitionId);
    onInitialRequisitionHandled?.();
    if (requisition) void Promise.resolve().then(() => chooseRequisition(requisition));
  });

  const preparePreview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    if (!selected) return;
    if (!selected.items.length) return setFormError('The approved requisition must include at least one order line.');
    if (!selectedSupplier) return setFormError('Choose an active supplier.');
    if (selected.procurement_method !== 'single_source' && !selectedQuoteId) return setFormError('Choose the awarded supplier quotation.');
    if (!deliveryAddress.trim()) return setFormError('Enter the delivery address.');
    if (!paymentTerms.trim()) return setFormError('Enter the purchase terms.');
    if (selected.items.some((item) => !Number.isFinite(Number(linePrices[item.id])) || Number(linePrices[item.id]) <= 0)) return setFormError('Enter a positive unit price for each approved item.');
    // On a Goods & services request the quotation also covers the services, which go to a contract.
    if (awardedAmount != null && selected.request_type === 'mixed' && computedTotal - Number(awardedAmount) > 0.01) return setFormError('The goods prices cannot exceed the awarded quotation amount.');
    if (awardedAmount != null && selected.request_type !== 'mixed' && Math.abs(computedTotal - Number(awardedAmount)) > 0.01) return setFormError('The item prices must add up to the awarded quotation amount.');
    setPreviewReady(true);
  };

  async function generateOrder() {
    if (!selected || !selectedSupplier || !previewReady || savingOrder) return;
    setSavingOrder(true); setFormError(''); setActionNotice('');
    try {
      const saved = await purchaseOrdersApi.generate(selected.id, {
        supplier: selectedSupplier.id,
        ...(selectedQuoteId ? { quote: selectedQuoteId } : {}),
        line_prices: selected.items.map((item) => ({ requisition_item: item.id, unit_price: Number(linePrices[item.id]).toFixed(2) })),
        delivery_address: deliveryAddress.trim(),
        expected_delivery_date: deliveryDate || null,
        terms: [paymentTerms.trim(), deliveryTerms.trim(), notes.trim()].filter(Boolean).join('\n\n'),
      });
      setCreatedOrder(saved);
      setOrders((current) => [saved, ...current.filter((order) => order.id !== saved.id)]);
      setActionNotice(`${saved.reference} was generated and saved. Review it before dispatching to the supplier.`);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/purchase-orders/' } }));
    } catch (reason) {
      setFormError(apiErrorMessage(reason, 'The purchase order could not be generated.'));
    } finally {
      setSavingOrder(false);
    }
  }

  async function dispatchOrder(order: PurchaseOrderRecord, recipients: number[]) {
    if (dispatchingId != null) return;
    setDispatchingId(order.id); setActionNotice('');
    try {
      const saved = await purchaseOrdersApi.dispatch(order.id, recipients);
      setOrders((current) => current.map((item) => item.id === saved.id ? saved : item));
      setCreatedOrder(saved);
      setActionNotice(saved.delivery_status === 'FAILED' ? saved.last_error || 'Dispatch failed. Correct the issue and retry.' : saved.delivery_status === 'SENT' ? `${saved.reference} was sent to ${saved.supplier_name}.` : `${saved.reference} is queued for delivery. Check order tracking for the result.`);
    } catch (reason) {
      setFormError(apiErrorMessage(reason, 'The purchase order could not be dispatched.'));
    } finally {
      setDispatchingId(null);
    }
  }

  return (
    <DashboardPageLayout
      eyebrow={createMode ? 'Home / Purchase Orders / Create Purchase Order' : 'Home / Purchase Orders / Purchase Order Management'}
      title={createMode ? 'Create Purchase Order' : 'Purchase Orders'}
      description={createMode ? 'Choose an approved requisition to prepare its purchase order.' : 'Prepare purchase orders from approved requisitions and review their progress.'}
      controls={createMode
        ? <button type="button" onClick={() => navigate('Purchase Orders')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Purchase Orders</button>
        : <div className="flex flex-wrap gap-2"><button type="button" onClick={() => navigate('Purchase Order Tracking')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Track POs</button><button type="button" onClick={() => navigate('Create Purchase Order')} className="rounded-lg bg-brand-500 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-600">+ Create PO</button></div>}
      className="procurement-purchase-orders"
    >
      {createMode && !selected && (
        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="select-approved-requisition-heading">
          <div className="border-b border-line p-4">
            <h2 id="select-approved-requisition-heading" className="m-0 text-base font-bold text-content">Select approved requisition</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Choose an approved requisition with an approved sourcing decision.</p>
          </div>
          {loading ? <p className="m-0 p-6 text-sm text-muted" role="status">Loading approved requisitions…</p>
            : error ? <div className="flex flex-wrap items-center justify-between gap-3 p-6" role="alert"><p className="m-0 text-sm text-red-700 dark:text-red-300">{error}</p><button type="button" onClick={retryLoad} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Retry</button></div>
              : ready.length === 0 ? <p className="m-0 p-6 text-sm text-muted">No approved requisitions are ready for purchase order preparation.</p>
                : <div className="divide-y divide-line">{ready.map((record) => (
                  <button key={record.id} type="button" onClick={() => chooseRequisition(record)} className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface">
                    <span><strong className="block text-xs text-content">{requestCode(record.id)} · {record.title}</strong><span className="mt-1 block text-[10px] text-muted">{record.proposed_supplier || 'Choose a supplier'} · {record.procurement_method_display || 'Approved sourcing method'}</span></span>
                    <span className="text-xs font-semibold text-accent">Prepare PO <LuArrowRight className="inline" size={13} /></span>
                  </button>
                ))}</div>}
        </section>
      )}
      {!createMode && actionNotice && !selected && <p className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-content" role="status">{actionNotice}</p>}

      {!createMode && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Purchase order summary">
        <SummaryCard icon={<LuFileText size={18} />} label="Purchase orders" value={orders.length} detail="Saved procurement orders" />
        <SummaryCard icon={<LuClipboardList size={18} />} label="Awaiting PO" value={ready.length} detail="Approved and ready" />
        <SummaryCard icon={<LuPackageCheck size={18} />} label="Order value" value={formatMoney(issuedTotal)} detail="Saved purchase orders" />
        <SummaryCard icon={<LuPackageCheck size={18} />} label="Delivered" value={orders.filter((order) => order.latest_delivery_update?.status === 'DELIVERED').length} detail="Latest delivery update" />
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="po-management-heading">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 id="po-management-heading" className="m-0 text-base font-bold text-content">Purchase order queue</h2><p className="mb-0 mt-1 text-xs text-muted">Approved requisitions with an approved sourcing decision are ready for order preparation.</p></div>
          <label className="relative block w-full sm:max-w-[300px]" htmlFor="po-search"><span className="sr-only">Search purchase order queue</span><LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={15} aria-hidden="true" /><Input id="po-search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search by reference, supplier…" className="w-full" /></label>
        </div>
        <div className="flex gap-5 overflow-x-auto border-b border-line px-4" role="tablist" aria-label="Purchase order views">
          {(['Ready for PO', 'Issued POs'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:border-accent/40 hover:text-content'}`}>{tab}{tab === 'Ready for PO' ? ` (${ready.length})` : ''}</button>)}
        </div>
        {activeTab === 'Issued POs' ? (
          ordersError ? <div className="p-5" role="alert">{ordersError}<button type="button" className="ml-3 underline" onClick={retryLoad}>Retry</button></div> : orders.length === 0 ? <div className="p-10 text-center"><LuSend className="mx-auto text-muted" size={24} aria-hidden="true" /><h3 className="mb-0 mt-3 text-sm font-semibold text-content">No purchase orders yet</h3><p className="mb-0 mt-1 text-xs text-muted">Generated orders will appear here for review and dispatch.</p></div> : <DataTable
            label="Saved purchase orders"
            framed={false}
            minWidthClass="min-w-150"
            rows={orders}
            rowKey={(order) => order.id}
            columns={[
              { key: 'reference', header: 'PO number', className: 'font-semibold', cell: (order) => order.reference },
              { key: 'supplier', header: 'Supplier', cell: (order) => order.supplier_name },
              { key: 'request', header: 'Requisition', cell: (order) => <>{requestCode(order.requisition)}<div className="text-xs text-muted">{order.requisition_title}</div></> },
              { key: 'total', header: 'Value (UGX)', align: 'end', cell: (order) => formatMoney(order.total) },
              { key: 'status', header: 'Status', cell: (order) => <Badge tone={order.delivery_status === 'SENT' ? 'success' : order.delivery_status === 'FAILED' ? 'danger' : 'info'}>{order.status.replaceAll('_', ' ')}</Badge> },
              { key: 'action', header: 'Action', cell: (order) => order.delivery_status === 'SENT' ? <span className="text-xs text-muted">Sent {order.dispatched_at ? new Date(order.dispatched_at).toLocaleDateString() : ''}</span> : <Button size="sm" onClick={() => navigate('Purchase Order Tracking')}>Open in tracking</Button> },
            ]}
          />
        ) : <DataTable
          label="Requisitions ready for a purchase order"
          framed={false}
          minWidthClass="min-w-195"
          loading={loading}
          error={error}
          onRetry={retryLoad}
          rows={filteredReady}
          rowKey={(record) => record.id}
          empty={ready.length === 0
            ? { title: 'No requisitions are ready for a PO', description: 'A requisition must be approved and have an approved sourcing decision.' }
            : { title: 'No matching requisitions', description: 'Try another reference, supplier, or sourcing method.' }}
          columns={[
            { key: 'requisition', header: 'Requisition', cell: (record) => <><div className="font-semibold">{requestCode(record.id)}</div><div className="mt-1 max-w-56 truncate text-muted" title={record.title}>{record.title}</div></> },
            { key: 'supplier', header: 'Supplier', cell: (record) => record.single_source_purchase?.supplier_name || record.purchase_order_award?.supplier_name || record.proposed_supplier || <span className="text-muted">Supplier not recorded</span> },
            { key: 'approval', header: 'Award approval', cell: (record) => record.purchase_order_award ? <><Badge tone="success" dot>CFO approved</Badge><span className="mt-1 block text-xs text-muted">{record.purchase_order_award.award_reference}</span><span className="block text-xs text-muted">{record.purchase_order_award.approved_by_name} · {formatDate(record.purchase_order_award.approved_at)}</span></> : <span className="text-muted">Single-source approval</span> },
            { key: 'method', header: 'Method', className: 'text-muted', cell: (record) => record.procurement_method_display || (record.single_source_purchase ? 'Single source' : record.purchase_order_award ? 'Awarded sourcing' : 'Sourcing complete') },
            { key: 'value', header: 'Value (UGX)', align: 'end', className: 'whitespace-nowrap font-semibold', cell: (record) => { const amount = requisitionAmount(record); return amount == null ? 'Not provided' : formatMoney(amount); } },
            { key: 'status', header: 'Status', cell: () => <Badge tone="info">Awaiting PO</Badge> },
            { key: 'action', header: 'Action', cell: (record) => <Button size="sm" iconEnd={<LuArrowRight aria-hidden="true" />} onClick={() => chooseRequisition(record)}>Prepare</Button> },
          ]}
        />}
      </section>

      {ordersError && <p className="m-0 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900" role="status">Saved order status could not be refreshed: {ordersError}</p>}
      </>}

      {selected && <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="prepare-po-heading">
        <div className="border-b border-line p-4"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Order preparation</p><h2 id="prepare-po-heading" className="m-0 text-base font-bold text-content">Prepare PO · {requestCode(selected.id)}</h2></div>
        {createdOrder ? <div className="space-y-4 p-4">
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100" role="status"><strong>{createdOrder.reference} saved</strong><p className="mb-0 mt-1 text-sm">{createdOrder.supplier_name} · {formatMoney(createdOrder.total, { currency: createdOrder.currency })} · {createdOrder.status.replaceAll('_', ' ')}</p></div>
          <article className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-6 text-content" aria-label="Purchase order preview">
            <header className="border-b border-slate-200 pb-4"><strong className="text-lg tracking-wide text-content">GREENHILL</strong><p className="m-0 text-xs text-content">PROCUREMENT</p></header>
            <div className="my-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-500 bg-slate-900 p-4 text-white"><h3 className="m-0 text-lg font-bold">PURCHASE ORDER</h3><strong>{createdOrder.reference}</strong></div>
            <dl className="grid gap-3 text-xs sm:grid-cols-2"><div><dt className="font-bold text-content">SUPPLIER</dt><dd className="m-0 mt-1">{createdOrder.supplier_name}</dd></div><div><dt className="font-bold text-content">DEPARTMENT</dt><dd className="m-0 mt-1">{createdOrder.department_name || '—'}</dd></div><div><dt className="font-bold text-content">DELIVERY ADDRESS</dt><dd className="m-0 mt-1">{createdOrder.delivery_address}</dd></div><div><dt className="font-bold text-content">EXPECTED DELIVERY</dt><dd className="m-0 mt-1">{createdOrder.expected_delivery_date || 'As agreed'}</dd></div></dl>
            <table className="mt-4 w-full min-w-[650px] border-collapse text-left text-xs"><thead className="bg-slate-900 text-white"><tr>{['Product', 'Specification', 'Quantity', 'Unit price', 'Total'].map((heading) => <th key={heading} className="p-2">{heading}</th>)}</tr></thead><tbody>{createdOrder.lines.map((line) => <tr key={line.requisition_item} className="border-b border-slate-200"><td className="p-2 font-semibold">{line.name}</td><td className="whitespace-pre-wrap p-2">{line.details || '—'}</td><td className="p-2">{line.quantity} {line.unit}</td><td className="p-2">{formatMoney(line.unit_price)}</td><td className="p-2">{formatMoney(line.total)}</td></tr>)}</tbody></table>
            <p className="text-right text-sm font-bold">TOTAL ORDER: {formatMoney(createdOrder.total)}</p><p className="whitespace-pre-wrap text-xs"><strong>Terms: </strong>{createdOrder.terms}</p><p className="m-0 text-xs text-content">Signature status: {createdOrder.signing_state.replaceAll('_', ' ')}</p>
          </article>
          <Button variant="outline" onClick={() => { void purchaseOrdersApi.downloadTemplate(createdOrder).catch((reason: unknown) => setFormError(apiErrorMessage(reason, 'The template could not be downloaded.'))); }}>Download editable template</Button>
          <PurchaseOrderSigningPanel order={createdOrder} role="procurement" onChange={setCreatedOrder} />
          {createdOrder.signing_state === 'SIGNED' && createdOrder.delivery_status !== 'SENT' && <PurchaseOrderDispatchPanel order={createdOrder} busy={dispatchingId === createdOrder.id} onSend={(recipients) => void dispatchOrder(createdOrder, recipients)} />}
          {createdOrder.delivery_status === 'SENT' && <p className="m-0 text-sm text-emerald-800 dark:text-emerald-200">Dispatched to {createdOrder.supplier_email}.</p>}
          {actionNotice && <p role="status" className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-xs">{actionNotice}</p>}
          {formError && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">{formError}</p>}
          <Button variant="outline" onClick={() => { quoteRequest.current?.abort(); setSelectedId(null); setCreatedOrder(null); setActionNotice(''); }}>Back to purchase orders</Button>
        </div> : <form className="grid gap-4 p-4" onSubmit={preparePreview}>
          <div className="rounded-lg border border-line bg-surface p-3"><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Approved requisition</p><dl className="grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-muted">Reference</dt><dd className="mb-0 mt-1 font-semibold text-content">{requestCode(selected.id)}</dd></div><div><dt className="text-muted">Description</dt><dd className="mb-0 mt-1 font-semibold text-content">{description}</dd></div><div><dt className="text-muted">Department</dt><dd className="mb-0 mt-1 font-semibold text-content">{selected.department_name || '—'}</dd></div><div><dt className="text-muted">Awarded amount</dt><dd className="mb-0 mt-1 font-semibold text-content">{awardedAmount != null ? formatMoney(awardedAmount) : total == null ? 'Not provided' : formatMoney(total)}</dd></div></dl></div>
          <section className="overflow-hidden rounded-lg border border-line" aria-label="Approved purchase order lines"><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto_180px] gap-4 bg-table px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted"><span>Product</span><span>Specification</span><span>Quantity</span><span>Unit price (UGX)</span></div>{selected.items.length ? selected.items.map((item, index) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto_180px] items-center gap-4 border-t border-line px-3 py-3 text-xs text-content"><span>{itemName(selected, index)}</span><span>{item.notes || item.custom_details || '?'}</span><span>{item.quantity} {item.unit || ''}</span><Input aria-label={`Unit price for ${itemName(selected, index)}`} type="number" min="0.01" step="0.01" required readOnly={selected.purchase_order_award?.line_prices?.[item.id] != null} value={linePrices[item.id] ?? ''} onChange={(event) => { setLinePrices((current) => ({ ...current, [item.id]: event.target.value })); setPreviewReady(false); }} /></div>) : <p className="m-0 p-3 text-xs text-muted">No approved order lines were returned.</p>}</section>
          {selected.procurement_method !== 'single_source' && (quotesLoading ? <p className="m-0 text-xs text-muted" role="status">Loading awarded supplier quote…</p> : quotesError ? <p className="m-0 text-xs text-amber-800" role="status">{quotesError}</p> : <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-quote">Awarded quotation <span className="text-red-600">*</span><Select id="po-quote" required value={selectedQuoteId ?? ''} onChange={(event) => { const id = event.target.value ? Number(event.target.value) : null; setSelectedQuoteId(id); setPreviewReady(false); }}><option value="">Select awarded supplier quote</option>{quotes.map((quote) => <option key={quote.id} value={quote.id}>{quote.supplier_name} · {formatMoney(quote.amount, { currency: quote.currency })}</option>)}</Select></label>)}
          {supplierLoading ? <p className="m-0 text-xs text-muted" role="status">Loading active suppliers…</p> : supplierError ? <div className="flex flex-wrap items-center gap-3" role="alert"><p className="m-0 text-xs text-red-700 dark:text-red-300">{supplierError}</p><button type="button" onClick={retryLoad} className="rounded-md border border-line px-2.5 py-1.5 text-[10px] font-semibold text-content">Retry</button></div> : selected.procurement_method === 'single_source' ? <p className="m-0 text-xs text-muted">Single-source supplier: {selected.single_source_purchase?.supplier_name || selectedSupplier?.name || 'Supplier unavailable'}</p> : <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-supplier">Supplier <Select id="po-supplier" required disabled={Boolean(selectedQuote)} value={selectedQuote ? String(selectedSupplier?.id ?? '') : supplierId} onChange={(event) => { setSupplierId(event.target.value); setPreviewReady(false); }}><option value="">Select an active supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={String(supplier.id)}>{supplier.name} · {supplier.email}</option>)}</Select>{selectedQuote && !selectedSupplier && <span className="text-red-700">The awarded supplier is not in the active supplier list.</span>}</label>}
          {selectedQuote && !Object.keys(selected.purchase_order_award?.line_prices ?? {}).length && (
            <p className="m-0 text-xs text-muted">Enter the unit prices from the winning quotation. Its saved lines could not be matched to the requisition.</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-address">Delivery address <span className="text-red-600">*</span><Input id="po-delivery-address" required value={deliveryAddress} onChange={(event) => { setDeliveryAddress(event.target.value); setPreviewReady(false); }} placeholder="School, campus, and receiving point" /></label><label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-date">Expected delivery date<Input id="po-delivery-date" type="date" disabled={quotesLoading} value={deliveryDate} onChange={(event) => { setDeliveryDate(event.target.value); setPreviewReady(false); }} /></label></div>
          <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-payment-terms">Purchase and delivery terms <span className="text-red-600">*</span><Textarea id="po-payment-terms" required disabled={quotesLoading} value={paymentTerms} onChange={(event) => { setPaymentTerms(event.target.value); setPreviewReady(false); }} placeholder="Payment terms, delivery obligations, and other conditions" /></label>
          <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-terms">Delivery terms<Input id="po-delivery-terms" disabled={quotesLoading} value={deliveryTerms} onChange={(event) => { setDeliveryTerms(event.target.value); setPreviewReady(false); }} placeholder="e.g. DAP — delivered to campus store" /></label>
          <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-notes">Order notes<Textarea id="po-notes" value={notes} onChange={(event) => { setNotes(event.target.value); setPreviewReady(false); }} placeholder="Optional delivery or fulfilment instructions" /></label>
          {formError && <p className="m-0 text-xs text-red-700 dark:text-red-300" role="alert">{formError}</p>}
          {actionNotice && <p className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-content" role="status">{actionNotice}</p>}
          {previewReady && selectedSupplier && <section className="rounded-lg border border-accent/40 bg-accent/5 p-4" aria-live="polite"><div className="flex items-center justify-between gap-3"><h3 className="m-0 text-sm font-bold text-content">Purchase order review</h3><span className="rounded-full border border-blue-200 bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200">Ready to save</span></div><dl className="mt-3 grid gap-2 text-xs text-content sm:grid-cols-2"><div><dt className="text-muted">Official PO reference</dt><dd className="mb-0 mt-1 font-semibold">Assigned on save</dd></div><div><dt className="text-muted">Supplier</dt><dd className="mb-0 mt-1 font-semibold">{selectedSupplier.name}</dd></div><div><dt className="text-muted">Expected delivery</dt><dd className="mb-0 mt-1 font-semibold">{deliveryDate || 'As agreed'}</dd></div><div><dt className="text-muted">Total from item prices</dt><dd className="mb-0 mt-1 font-semibold">{formatMoney(computedTotal)}</dd></div></dl><p className="mb-0 mt-3 border-t border-line pt-3 text-xs text-muted">{paymentTerms}</p></section>}
          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-2 border-t border-line bg-panel/95 px-4 py-3 shadow-[0_-8px_20px_rgb(15_23_42/0.08)] backdrop-blur"><button type="button" onClick={() => navigate('Purchase Orders')} className="min-h-10 rounded-lg border border-slate-400 bg-white px-4 py-2 text-xs font-bold text-content transition-colors hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700">Cancel</button><button type="submit" className="min-h-10 rounded-lg border border-blue-700 bg-white px-4 py-2 text-xs font-bold text-blue-800 transition-colors hover:bg-blue-50 dark:border-blue-400 dark:bg-slate-800 dark:text-blue-200 dark:hover:bg-slate-700">Review order</button>{previewReady && <Button type="button" disabled={savingOrder || !selectedSupplier || quotesLoading} iconStart={<LuFileText aria-hidden="true" />} onClick={() => void generateOrder()}>{savingOrder ? 'Saving…' : 'Generate purchase order'}</Button>}</div>
        </form>
        }
      </section>}
    </DashboardPageLayout>
  );
}

function SummaryCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: number | string; detail: string }) {
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">{icon}</span><div className="min-w-0"><p className="m-0 text-xs text-muted">{label}</p><strong className="mt-1 block truncate text-xl text-content">{value}</strong><small className="mt-1 block text-[10px] text-muted">{detail}</small></div></article>;
}
