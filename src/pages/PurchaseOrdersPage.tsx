import { BidEvaluationPage } from './BidEvaluationPage.tsx';
import { handleOrderDelivery } from './procurement/purchaseOrderDelivery.ts';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowRight, LuClipboardList, LuDownload, LuPackageCheck, LuSearch } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi, type SupplierQuoteRecord } from '../api/procurement/evaluations.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';
import { formatMoney } from '../lib/format/index.ts';
import { Badge, Button, Input, Select, Textarea } from '../design-system/ui/index.ts';
import { DataTable } from '../components/data/index.ts';
import { PurchaseOrderDispatchPanel } from '../components/procurement/PurchaseOrderDispatchPanel.tsx';

type OrderTab = 'Completed quotations' | 'Direct responses' | 'Approved requisitions' | 'Issued POs';

function requisitionAmount(record: RequisitionRecord) {
  if (record.estimated_total != null && Number.isFinite(Number(record.estimated_total))) return Number(record.estimated_total);
  const values = record.items.map((item) => Number(item.unit_price ?? item.estimated_unit_cost) * item.quantity);
  return values.length && values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) : null;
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
  navigate, directRequestId = null, createMode = false, initialRequisitionId = null, onInitialRequisitionHandled,
}: {
  navigate: Navigate;
  createMode?: boolean;
  directRequestId?: number | null;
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
  const [excludedItems, setExcludedItems] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<OrderTab>(directRequestId !== null ? 'Direct responses' : 'Completed quotations');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [linePrices, setLinePrices] = useState<Record<number, string>>({});
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [terms, setTerms] = useState('');
  const [createdOrder, setCreatedOrder] = useState<PurchaseOrderRecord | null>(null);
  const [editingOrder, setEditingOrder] = useState(false);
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
  const ready = useMemo(() => approved.filter((record) => (
    ['goods', 'services', 'mixed'].includes(record.request_type)
    && !record.purchase_order
    && record.contract_award?.next_document !== 'CONTRACT'
    && !orders.some((order) => order.requisition === record.id)
  )), [approved, orders]);
  const quoted = ready.filter((record) => Boolean(record.purchase_order_award));
  const manual = ready.filter((record) => !record.purchase_order_award
    && (record.procurement_method === 'single_source' || !record.procurement_method));
  const selectedRecord = ready.find((record) => record.id === selectedId);
  const selected = selectedRecord && selectedRecord.request_type === 'mixed' && !selectedRecord.purchase_order_award?.next_document
    ? { ...selectedRecord, items: selectedRecord.items.filter((item) => item.item_type === 'goods') }
    : selectedRecord ?? null;
  const selectedQuote = quotes.find((quote) => quote.id === selectedQuoteId) ?? null;
  const canSelectLines = selected && !selected.purchase_order_award && !selected.single_source_purchase && selected.items.length > 1;
  const orderItems = selected?.items.filter((item) => !canSelectLines || !excludedItems.includes(item.id)) ?? [];
  const issuedTotal = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const query = searchTerm.trim().toLowerCase();
  const visibleRows = (activeTab === 'Completed quotations' ? quoted : manual).filter((record) =>
    !query || [requestCode(record.id), record.title, record.proposed_supplier ?? '', record.procurement_method_display ?? '']
      .some((value) => value.toLowerCase().includes(query)));

  const chooseRequisition = async (record: RequisitionRecord) => {
    quoteRequest.current?.abort();
    const controller = new AbortController();
    quoteRequest.current = controller;
    setExcludedItems([]);
    setSelectedId(record.id);
    setCreatedOrder(null);
    setEditingOrder(false);
    setQuotes([]);
    setSelectedQuoteId(null);
    setQuotesError('');
    setActionNotice('');
    setFormError('');
    setDeliveryAddress('');
    setTerms('');
    setSelectedSupplierId(record.single_source_purchase?.supplier ? String(record.single_source_purchase.supplier) : '');
    const goodsItems = record.request_type === 'mixed' && !record.purchase_order_award?.next_document ? record.items.filter((item) => item.item_type === 'goods') : record.items;
    const initialPrices = {
      ...Object.fromEntries(goodsItems.map((item) => [item.id, String(item.unit_price ?? item.estimated_unit_cost ?? '')])),
      ...(record.purchase_order_award?.line_prices ?? {}),
    };
    setLinePrices(initialPrices);
    if (!record.purchase_order_award) return;
    setQuotesLoading(true);
    try {
      const supplierQuotes = await evaluationsApi.listQuotes(record.purchase_order_award.solicitation_id, controller.signal);
      if (controller.signal.aborted) return;
      const awarded = supplierQuotes.find((quote) => quote.id === record.purchase_order_award?.winning_quote_id && quote.status === 'AWARDED');
      if (!awarded) { setQuotesError('The completed supplier quotation could not be loaded.'); return; }
      setQuotes([awarded]);
      setSelectedQuoteId(awarded.id);
    } catch (reason) {
      if (!controller.signal.aborted) setQuotesError(apiErrorMessage(reason, 'The supplier quotation could not be loaded.'));
    } finally {
      if (!controller.signal.aborted) setQuotesLoading(false);
    }
  };

  useEffect(() => {
    if (loading || error || initialRequisitionId === null) return;
    const record = ready.find((item) => item.id === initialRequisitionId);
    onInitialRequisitionHandled?.();
    if (record) void Promise.resolve().then(() => chooseRequisition(record));
  });

  const generateOrder = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!selected || savingOrder) return;
    const supplierId = selected.purchase_order_award?.supplier_id ?? Number(selectedSupplierId);
    const supplier = suppliers.find((item) => item.id === supplierId);
    if (!supplier) { setFormError('Choose an active supplier.'); return; }
    if (!orderItems.length) { setFormError('The request has no goods or services lines for a purchase order.'); return; }
    if (orderItems.some((item) => !Number.isFinite(Number(linePrices[item.id])) || Number(linePrices[item.id]) <= 0)) {
      setFormError('Enter a positive unit price for every line.'); return;
    }
    setSavingOrder(true); setFormError(''); setActionNotice('');
    try {
      const saved = await purchaseOrdersApi.generate(selected.id, {
        supplier: supplier.id,
        ...(selectedQuoteId ? { quote: selectedQuoteId } : {}),
        ...(canSelectLines && excludedItems.length ? { priced_items_only: true } : {}),
        line_prices: orderItems.map((item) => ({ requisition_item: item.id, unit_price: Number(linePrices[item.id]).toFixed(2) })),
        ...(selectedQuoteId || !deliveryAddress.trim() ? {} : { delivery_address: deliveryAddress.trim() }),
        ...(selectedQuoteId || !terms.trim() ? {} : { terms: terms.trim() }),
      });
      setCreatedOrder(saved);
      setOrders((current) => [saved, ...current.filter((order) => order.id !== saved.id)]);
      setActionNotice(`${saved.reference} is saved. Download its PDF or send it to the supplier.`);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/purchase-orders/' } }));
    } catch (reason) {
      setFormError(apiErrorMessage(reason, 'The purchase order could not be saved.'));
    } finally {
      setSavingOrder(false);
    }
  };

  const openOrder = (order: PurchaseOrderRecord) => {
    setSelectedId(null);
    setCreatedOrder(order);
    setEditingOrder(false);
    setSelectedSupplierId(String(order.supplier));
    setLinePrices(Object.fromEntries(order.lines.map((line) => [line.requisition_item, line.unit_price])));
    setDeliveryAddress(order.delivery_address);
    setExpectedDeliveryDate(order.expected_delivery_date ?? '');
    setTerms(order.terms);
    setFormError('');
    setActionNotice('');
  };

  const startEdit = (order: PurchaseOrderRecord) => {
    openOrder(order);
    setEditingOrder(true);
  };

  const saveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!createdOrder || savingOrder) return;
    if (createdOrder.lines.some((line) => !Number.isFinite(Number(linePrices[line.requisition_item])) || Number(linePrices[line.requisition_item]) <= 0)) {
      setFormError('Enter a positive unit price for every order line.'); return;
    }
    setSavingOrder(true); setFormError('');
    try {
      const updated = await purchaseOrdersApi.update(createdOrder.id, {
        ...(createdOrder.quote ? {} : { supplier: Number(selectedSupplierId) }),
        line_prices: createdOrder.lines.map((line) => ({ requisition_item: line.requisition_item, unit_price: Number(linePrices[line.requisition_item]).toFixed(2) })),
        delivery_address: deliveryAddress.trim(), terms: terms.trim(),
        expected_delivery_date: expectedDeliveryDate || null,
      });
      setCreatedOrder(updated);
      setOrders((current) => current.map((order) => order.id === updated.id ? updated : order));
      setEditingOrder(false);
      setActionNotice(`${updated.reference} updated. Download the new PDF or send the updated order to the supplier.`);
    } catch (reason) {
      setFormError(apiErrorMessage(reason, 'The purchase order could not be updated.'));
    } finally { setSavingOrder(false); }
  };

  async function dispatchOrder(order: PurchaseOrderRecord) {
    if (dispatchingId != null) return;
    setDispatchingId(order.id); setActionNotice('');
    try {
      const saved = await purchaseOrdersApi.dispatch(order.id);
      setOrders((current) => current.map((item) => item.id === saved.id ? saved : item));
      setCreatedOrder(saved);
      setActionNotice(handleOrderDelivery(saved, navigate));
    } catch (reason) {
      setFormError(apiErrorMessage(reason, 'The purchase order could not be sent.'));
    } finally { setDispatchingId(null); }
  }

  const closePreparation = () => {
    quoteRequest.current?.abort();
    setSelectedId(null); setCreatedOrder(null); setEditingOrder(false); setActionNotice(''); setFormError('');
  };

  return (
    <DashboardPageLayout
      eyebrow={createMode ? 'Home / Purchase Orders / Create Purchase Order' : 'Home / Purchase Orders / Purchase Order Management'}
      title={createMode ? 'Create Purchase Order' : 'Purchase Orders'}
      description={createMode ? 'Choose an approved requisition to prepare its purchase order.' : 'Prepare purchase orders from completed quotations or approved requisitions, then save, download, send and update them before delivery.'}
      className="procurement-purchase-orders"
      controls={createMode
        ? <Button variant="outline" onClick={() => navigate('Purchase Orders')}>Back to Purchase Orders</Button>
        : <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => navigate('Purchase Order Tracking')}>Track POs</Button><Button onClick={() => navigate('Create Purchase Order')}>+ Create PO</Button></div>}>
      <>
        {!createMode && <section className="grid gap-3 sm:grid-cols-3" aria-label="Purchase order summary">
          <SummaryCard icon={<LuClipboardList size={18} />} label="Awaiting PO" value={ready.length} detail="Approved and ready" />
          <SummaryCard icon={<LuPackageCheck size={18} />} label="Order value" value={formatMoney(issuedTotal)} detail="Saved purchase orders" />
          <SummaryCard icon={<LuPackageCheck size={18} />} label="Delivered" value={orders.filter((order) => order.receiving_status === 'RECEIVED').length} detail="Orders received by stores" />
        </section>}
        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="po-management-heading">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 id="po-management-heading" className="m-0 text-base font-bold text-content">Purchase order queue</h2><p className="mb-0 mt-1 text-xs text-muted">Review direct responses, create orders from completed quotations or enter approved prices.</p></div>
            <label className="relative block w-full sm:max-w-[300px]" htmlFor="po-search"><span className="sr-only">Search purchase order queue</span><LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={15} aria-hidden="true" /><Input id="po-search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search requisitions or suppliers" className="w-full" /></label>
          </div>
          <div className="flex gap-5 overflow-x-auto border-b border-line px-4" role="tablist" aria-label="Purchase order views">
            {(['Completed quotations', 'Direct responses', 'Approved requisitions', 'Issued POs'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:border-accent/40 hover:text-content'}`}>{tab}{tab === 'Direct responses' ? '' : tab === 'Completed quotations' ? ` (${quoted.length})` : tab === 'Approved requisitions' ? ` (${manual.length})` : ` (${orders.length})`}</button>)}
          </div>
          {activeTab === 'Direct responses' ? (
            <BidEvaluationPage direct initialRequisitionId={directRequestId} initialTab="quotes" query={searchTerm}
              onCreatePurchaseOrder={async (id) => {
                try {
                  const refreshed = await requisitionsApi.listApproved();
                  const request = refreshed.find((item) => item.id === id && item.purchase_order_award);
                  if (!request) throw new Error('The chosen quotation is unavailable for ordering.');
                  setRecords(refreshed);
                  setActiveTab('Completed quotations');
                  await chooseRequisition(request);
                } catch (reason) {
                  setError(apiErrorMessage(reason, 'The awarded request could not be loaded.'));
                  setActiveTab('Completed quotations');
                }
              }}
              onPrepareContract={(id) => {
                navigate('Create Contract');
                window.history.replaceState(window.history.state, '', `${window.location.pathname}?request=${id}`);
              }} />
          ) : activeTab === 'Issued POs' ? (
            ordersError ? <div className="p-5" role="alert">{ordersError}<button type="button" className="ml-3 underline" onClick={retryLoad}>Retry</button></div> : <DataTable
              label="Saved purchase orders" framed={false} minWidthClass="min-w-150" rows={orders} rowKey={(order) => order.id}
              loading={false} empty={{ title: 'No purchase orders yet.', description: 'Saved orders appear here.' }}
              columns={[
                { key: 'reference', header: 'PO number', className: 'font-semibold', cell: (order) => order.reference },
                { key: 'supplier', header: 'Supplier', cell: (order) => order.supplier_name },
                { key: 'request', header: 'Requisition', cell: (order) => <>{requestCode(order.requisition)}<div className="text-xs text-muted">{order.requisition_title}</div></> },
                { key: 'total', header: 'Value (UGX)', align: 'end', cell: (order) => formatMoney(order.total) },
                { key: 'status', header: 'Status', cell: (order) => <Badge tone={order.receiving_status === 'RECEIVED' ? 'success' : order.delivery_status === 'SENT' ? 'info' : order.delivery_status === 'FAILED' ? 'danger' : 'warning'}>{order.receiving_status === 'RECEIVED' ? 'Delivered' : order.status.replaceAll('_', ' ')}</Badge> },
                { key: 'action', header: 'Action', cell: (order) => <Button size="sm" variant="outline" onClick={() => openOrder(order)}>Open PO</Button> },
              ]}
            />
          ) : <DataTable
            label={activeTab} framed={false} minWidthClass="min-w-195" loading={loading} error={error || null} onRetry={retryLoad}
            rows={visibleRows} rowKey={(record) => record.id}
            empty={{ title: activeTab === 'Completed quotations' ? 'No completed supplier quotations are ready.' : 'No unquoted approved requisitions are ready.', description: activeTab === 'Completed quotations' ? 'An awarded supplier quotation appears here once evaluation is complete.' : 'Approved requests without an RFQ or RFP appear here for manual supplier and price entry.' }}
            columns={[
              { key: 'requisition', header: 'Requisition', cell: (record) => <><div className="font-semibold">{requestCode(record.id)}</div><div className="mt-1 max-w-56 truncate text-muted" title={record.title}>{record.title}</div></> },
              { key: 'supplier', header: 'Supplier', cell: (record) => record.purchase_order_award?.supplier_name || record.single_source_purchase?.supplier_name || record.proposed_supplier || <span className="text-muted">Select supplier</span> },
              { key: 'method', header: 'Source', className: 'text-muted', cell: (record) => record.purchase_order_award ? 'Completed supplier quotation' : record.single_source_purchase ? 'Single source' : 'No quotation' },
              { key: 'value', header: 'Approved value (UGX)', align: 'end', className: 'whitespace-nowrap font-semibold', cell: (record) => { const amount = requisitionAmount(record); return amount == null ? 'Not provided' : formatMoney(amount); } },
              { key: 'status', header: 'Status', cell: () => <Badge tone="info">Awaiting PO</Badge> },
              { key: 'action', header: 'Action', cell: (record) => <Button size="sm" aria-label={`${record.purchase_order_award ? 'Create PO from quotation' : 'Enter prices'} for ${record.title}`} iconEnd={<LuArrowRight aria-hidden="true" />} onClick={() => void chooseRequisition(record)}>{record.purchase_order_award ? 'Create from quotation' : 'Enter prices'}</Button> },
            ]}
          />}
        </section>
        {ordersError && activeTab !== 'Issued POs' && <p role="status" className="m-0 text-xs text-amber-800">Saved order status could not be refreshed: {ordersError}</p>}
      </>

      {selected && <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="prepare-po-heading">
        <div className="border-b border-line p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Order preparation</p><h2 id="prepare-po-heading" className="m-0 text-base font-bold text-content">{selectedQuote ? 'Create PO from completed quotation' : 'Prepare purchase order'} · {requestCode(selected.id)}</h2></div>
        {quotesLoading ? <p className="p-4 text-sm text-muted" role="status">Loading completed quotation…</p> : <form className="grid gap-4 p-4" onSubmit={(event) => void generateOrder(event)}>
          <div className="rounded-lg border border-line bg-surface p-3"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Approved requisition</p><dl className="grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-muted">Reference</dt><dd className="mb-0 mt-1 font-semibold text-content">{requestCode(selected.id)}</dd></div><div><dt className="text-muted">Description</dt><dd className="mb-0 mt-1 font-semibold text-content">{selected.title}</dd></div><div><dt className="text-muted">Department</dt><dd className="mb-0 mt-1 font-semibold text-content">{selected.department_name || '—'}</dd></div><div><dt className="text-muted">Approved amount</dt><dd className="mb-0 mt-1 font-semibold text-content">{requisitionAmount(selected) == null ? 'Not provided' : formatMoney(requisitionAmount(selected)!)}</dd></div></dl></div>
          {selectedQuote ? <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100"><strong>{selectedQuote.supplier_name} · {formatMoney(selectedQuote.amount)}</strong><p className="mb-0 mt-1 text-xs">The supplier, line prices, delivery date and quotation terms will be copied into the saved PO automatically.</p></div> : <>
            <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-supplier">Supplier <Select id="po-supplier" required disabled={supplierLoading || Boolean(supplierError) || Boolean(selected.single_source_purchase)} value={selected.single_source_purchase ? String(selected.single_source_purchase.supplier) : selectedSupplierId} onChange={(event) => setSelectedSupplierId(event.target.value)}><option value="">Select active supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={String(supplier.id)}>{supplier.name} · {supplier.email}</option>)}</Select></label>
          </>}
          {canSelectLines && <p className="text-sm text-muted">Select the items to order. Only one purchase order can be saved per request. Omitted items cannot be ordered separately from this request.</p>}
          <section className="overflow-x-auto rounded-lg border border-line" aria-label="Purchase order lines"><div className="grid grid-cols-[minmax(0,1fr)_auto_180px] gap-4 bg-table px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted"><span>Product / specification</span><span>Quantity</span><span>Unit price (UGX)</span></div>{selected.items.length ? selected.items.map((item, index) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_180px] items-center gap-4 border-t border-line px-3 py-3 text-xs text-content"><span>
            {canSelectLines && <input type="checkbox" aria-label={`Include ${itemName(selected, index)}`}
              checked={!excludedItems.includes(item.id)}
              onChange={() => setExcludedItems((ids) => ids.includes(item.id)
                ? ids.filter((id) => id !== item.id) : [...ids, item.id])} />}
            <strong className="block">{itemName(selected, index)}</strong><small className="whitespace-pre-wrap text-muted">{item.notes || item.custom_details || ''}</small></span><span>{item.quantity} {item.unit || ''}</span><Input aria-label={`Unit price for ${itemName(selected, index)}`} type="number" min="0.01" step="0.01" required disabled={Boolean(canSelectLines && excludedItems.includes(item.id))} readOnly={Boolean(selectedQuote && selected.purchase_order_award?.line_prices?.[item.id] != null)} value={linePrices[item.id] ?? ''} onChange={(event) => setLinePrices((current) => ({ ...current, [item.id]: event.target.value }))} /></div>) : <p className="m-0 p-3 text-xs text-muted">No order lines are available.</p>}</section>
          {!selectedQuote && <>
            <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-delivery-address">Delivery address <Input id="po-delivery-address" value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} placeholder="Optional: defaults to the requisition campus" /></label>
            <label className="grid gap-1.5 text-xs font-semibold text-content" htmlFor="po-terms">Purchase and delivery terms <Textarea id="po-terms" value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Optional: standard Greenhill delivery terms will be used" /></label>
          </>}
          {quotesError && <p className="m-0 text-xs text-danger" role="alert">{quotesError}</p>}
          {supplierError && <p className="m-0 text-xs text-danger" role="alert">{supplierError}</p>}
          {formError && <p className="m-0 text-xs text-danger" role="alert">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3"><Button variant="outline" type="button" onClick={closePreparation}>Cancel</Button><Button type="submit" disabled={savingOrder || quotesLoading || supplierLoading || !orderItems.length}>{savingOrder ? 'Saving…' : selectedQuote ? 'Create purchase order PDF' : 'Save purchase order'}</Button></div>
        </form>}
      </section>}

      {createdOrder && <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="saved-po-heading">
        <div className="border-b border-line p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Saved purchase order</p><h2 id="saved-po-heading" className="m-0 text-base font-bold text-content">{createdOrder.reference} · {createdOrder.supplier_name}</h2></div>
        <div className="grid gap-4 p-4">
          <p className="m-0 text-sm font-semibold">Total: {formatMoney(createdOrder.total, { currency: createdOrder.currency })} · {createdOrder.receiving_status === 'RECEIVED' ? 'Delivered' : createdOrder.status.replaceAll('_', ' ')}</p>
          {editingOrder ? <form className="grid gap-4" onSubmit={(event) => void saveEdit(event)}>
            {!createdOrder.quote && <label className="grid gap-1.5 text-xs font-semibold" htmlFor="edit-po-supplier">Supplier <Select id="edit-po-supplier" value={selectedSupplierId} onChange={(event) => setSelectedSupplierId(event.target.value)}>{suppliers.map((supplier) => <option key={supplier.id} value={String(supplier.id)}>{supplier.name} · {supplier.email}</option>)}</Select></label>}
            <section className="grid gap-2" aria-label="Edit purchase order prices">{createdOrder.lines.map((line) => <label key={line.requisition_item} className="grid grid-cols-[minmax(0,1fr)_180px] items-center gap-3 text-xs"><span>{line.name} · {line.quantity} {line.unit}</span><Input aria-label={`Edit unit price for ${line.name}`} type="number" min="0.01" step="0.01" value={linePrices[line.requisition_item] ?? ''} onChange={(event) => setLinePrices((current) => ({ ...current, [line.requisition_item]: event.target.value }))} /></label>)}</section>
            <label className="grid gap-1.5 text-xs font-semibold" htmlFor="edit-po-address">Delivery address <Input id="edit-po-address" required value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} /></label>
            <label className="grid gap-1.5 text-xs font-semibold" htmlFor="edit-po-date">Expected delivery date <Input id="edit-po-date" type="date" value={expectedDeliveryDate} onChange={(event) => setExpectedDeliveryDate(event.target.value)} /></label>
            <label className="grid gap-1.5 text-xs font-semibold" htmlFor="edit-po-terms">Purchase and delivery terms <Textarea id="edit-po-terms" required value={terms} onChange={(event) => setTerms(event.target.value)} /></label>
            {formError && <p role="alert" className="m-0 text-xs text-danger">{formError}</p>}
            <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditingOrder(false)}>Cancel edit</Button><Button type="submit" disabled={savingOrder || createdOrder.receiving_status !== 'NOT_RECEIVED'}>{savingOrder ? 'Saving…' : 'Save PO changes'}</Button></div>
          </form> : <>
            <div className="overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-left text-xs"><thead className="bg-table"><tr>{['Product', 'Specification', 'Quantity', 'Unit price (UGX)', 'Total (UGX)'].map((heading) => <th key={heading} className="p-2">{heading}</th>)}</tr></thead><tbody>{createdOrder.lines.map((line) => <tr key={line.requisition_item} className="border-b border-line"><td className="p-2 font-semibold">{line.name}</td><td className="whitespace-pre-wrap p-2">{line.details || '—'}</td><td className="p-2">{line.quantity} {line.unit}</td><td className="p-2">{formatMoney(line.unit_price)}</td><td className="p-2">{formatMoney(line.total)}</td></tr>)}</tbody></table></div>
            {(createdOrder.receiving_status !== 'NOT_RECEIVED' || createdOrder.latest_delivery_update?.status === 'DELIVERED') && <p role="status" className="m-0 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Goods have been delivered or received. This purchase order is locked.</p>}
            <div className="flex flex-wrap gap-2"><Button variant="outline" iconStart={<LuDownload aria-hidden="true" />} onClick={() => void purchaseOrdersApi.downloadDocument(createdOrder).catch((reason: unknown) => setFormError(apiErrorMessage(reason, 'The purchase order PDF could not be downloaded.')))}>Download PDF</Button>{createdOrder.receiving_status === 'NOT_RECEIVED' && createdOrder.latest_delivery_update?.status !== 'DELIVERED' && <Button variant="outline" onClick={() => startEdit(createdOrder)}>Edit purchase order</Button>}</div>
            {createdOrder.receiving_status === 'NOT_RECEIVED' && createdOrder.latest_delivery_update?.status !== 'DELIVERED' && createdOrder.delivery_status !== 'SENT' && <PurchaseOrderDispatchPanel order={createdOrder} busy={dispatchingId === createdOrder.id} onSend={() => void dispatchOrder(createdOrder)} onChange={setCreatedOrder} />}
            {createdOrder.delivery_status === 'SENT' && <p role="status" className="m-0 text-xs text-emerald-800">Sent to {createdOrder.supplier_email}. If you edit the PO, send the updated version again.</p>}
          </>}
          {actionNotice && <p role="status" className="m-0 rounded-lg border border-line bg-surface px-3 py-2 text-xs">{actionNotice}</p>}
          <div className="flex justify-end"><Button variant="outline" onClick={closePreparation}>Back to purchase orders</Button></div>
        </div>
      </section>}
    </DashboardPageLayout>
  );
}

function SummaryCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: number | string; detail: string }) {
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">{icon}</span><div className="min-w-0"><p className="m-0 text-xs text-muted">{label}</p><strong className="mt-1 block truncate text-xl text-content">{value}</strong><small className="mt-1 block text-xs text-muted">{detail}</small></div></article>;
}
