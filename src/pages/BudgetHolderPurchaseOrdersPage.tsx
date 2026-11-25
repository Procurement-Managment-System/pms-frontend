import { useEffect, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import {
  BUDGET_HOLDER_ORDER_PAGE_SIZE,
  budgetHolderOrdersApi,
  type BudgetHolderOrder,
  type BudgetHolderOrderDetail,
  type ReceivingStatus,
} from '../api/budgets/budgetHolderOrders.ts';
import { DataTable } from '../components/data/index.ts';
import { DetailItem, DetailList, DetailSection } from '../components/detail/index.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { WorkflowStatusBadge } from '../components/status/WorkflowStatusBadge.tsx';
import { Drawer, SearchInput, Select } from '../design-system/ui/index.ts';
import { formatDate, formatDateTime, formatMoney } from '../lib/format/index.ts';

const receivingLabels: Record<ReceivingStatus, string> = {
  NOT_RECEIVED: 'Not received',
  PARTIALLY_RECEIVED: 'Partially received',
  RECEIVED: 'Received',
};

const message = (cause: unknown, fallback: string) => (cause instanceof Error && cause.message ? cause.message : fallback);

/** Dispatched purchase orders for the holder's budget lines, read-only, on the Finance list and drawer layout. */
export function BudgetHolderPurchaseOrdersPage() {
  const [search, setSearch] = useState('');
  const [receivingStatus, setReceivingStatus] = useState<ReceivingStatus | ''>('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<BudgetHolderOrder[]>([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<BudgetHolderOrder | null>(null);
  const [detail, setDetail] = useState<BudgetHolderOrderDetail | null>(null);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    budgetHolderOrdersApi.list({ page, search, receivingStatus }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setOrders(result.results);
      setCount(result.count);
      setError('');
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      setOrders([]);
      setCount(0);
      setError(message(cause, 'Purchase orders could not be loaded.'));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [page, receivingStatus, revision, search]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    budgetHolderOrdersApi.get(selected.id, controller.signal).then((record) => {
      if (!controller.signal.aborted) setDetail(record);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setDetailError(message(cause, 'Order details could not be loaded.'));
    });
    return () => controller.abort();
  }, [selected]);

  function reload(update: () => void) {
    setLoading(true);
    update();
  }

  function openOrder(order: BudgetHolderOrder) {
    setDetail(null);
    setDetailError('');
    setSelected(order);
  }

  const pageCount = Math.max(1, Math.ceil(count / BUDGET_HOLDER_ORDER_PAGE_SIZE));
  const firstRow = count ? (page - 1) * BUDGET_HOLDER_ORDER_PAGE_SIZE + 1 : 0;
  const lastRow = Math.min(page * BUDGET_HOLDER_ORDER_PAGE_SIZE, count);

  return (
    <DashboardPageLayout
      eyebrow="Budget Holder / Purchase Orders"
      title="Purchase orders"
      description="Dispatched purchase orders raised against your budget lines."
      controls={<button type="button" onClick={() => reload(() => setRevision((value) => value + 1))} disabled={loading} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content disabled:opacity-50"><LuRefreshCw size={14} />Refresh</button>}
    >
      <DataTable
        label="Purchase orders"
        rows={orders}
        rowKey={(order) => order.id}
        loading={loading}
        error={error}
        onRetry={() => reload(() => setRevision((value) => value + 1))}
        empty={{ title: 'No dispatched purchase orders match these filters.' }}
        summary={loading ? 'Loading purchase orders…' : `Showing ${firstRow}–${lastRow} of ${count.toLocaleString()} purchase orders`}
        pagination={{ page, pageCount, onPageChange: (next) => reload(() => setPage(next)) }}
        toolbar={<div className="grid gap-3 sm:grid-cols-[minmax(220px,2fr)_minmax(160px,1fr)]">
          <SearchInput aria-label="Search purchase orders" placeholder="Search by order number, request or supplier…" value={search}
            onValueChange={(value) => reload(() => { setPage(1); setSearch(value); })} />
          <Select aria-label="Receiving status" value={receivingStatus}
            onChange={(event) => reload(() => { setPage(1); setReceivingStatus(event.target.value as ReceivingStatus | ''); })}>
            <option value="">All receiving statuses</option>
            {Object.entries(receivingLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>}
        columns={[
          { key: 'reference', header: 'PO number', className: 'whitespace-nowrap font-semibold', cell: (order) => order.reference },
          { key: 'title', header: 'Request', cell: (order) => order.title },
          { key: 'supplier', header: 'Supplier', cell: (order) => order.supplier_name, hideBelow: 'md' },
          { key: 'receiving', header: 'Receiving status', cell: (order) => <WorkflowStatusBadge status={receivingLabels[order.receiving_status] ?? order.receiving_status} /> },
          { key: 'expected', header: 'Expected delivery', className: 'whitespace-nowrap', cell: (order) => formatDate(order.expected_delivery_date), hideBelow: 'lg' },
          { key: 'total', header: 'Amount', align: 'end', className: 'whitespace-nowrap', cell: (order) => formatMoney(order.total, { currency: order.currency }) },
          { key: 'actions', header: 'Actions', cell: (order) => <button type="button" className="font-semibold text-accent hover:underline" aria-label={`View ${order.reference}`} onClick={() => openOrder(order)}>View details</button> },
        ]}
      />

      {selected && (
        <Drawer open size="lg" onClose={() => setSelected(null)} title={selected.reference} description="Purchase Order Details" closeLabel="Close purchase order details">
          {detailError ? <FinanceAlert tone="error">{detailError}</FinanceAlert> : !detail ? <p role="status" className="mt-4 text-xs text-muted">Loading order details…</p> : (
            <>
              <DetailSection title="Order Information">
                <DetailList columns={2}>
                  <DetailItem label="Purchase request" value={detail.title} />
                  <DetailItem label="Supplier" value={detail.supplier_name} />
                  <DetailItem label="Amount" value={formatMoney(detail.total, { currency: detail.currency })} />
                  <DetailItem label="Receiving status" value={receivingLabels[detail.receiving_status] ?? detail.receiving_status} />
                  <DetailItem label="Dispatched" value={formatDateTime(detail.dispatched_at)} />
                  <DetailItem label="Expected delivery" value={formatDate(detail.expected_delivery_date)} />
                </DetailList>
              </DetailSection>
              <DetailSection title="Delivery and Terms">
                <DetailList>
                  <DetailItem label="Delivery address" value={detail.delivery_address || undefined} />
                  <DetailItem label="Terms" value={detail.terms || undefined} />
                </DetailList>
              </DetailSection>
              <DetailSection title={`Order Lines (${detail.lines.length})`}>
                <DataTable label="Order lines" framed={false} minWidthClass="min-w-0" rows={detail.lines} rowKey={(line) => detail.lines.indexOf(line)}
                  empty={{ title: 'No order lines are recorded.' }}
                  columns={[
                    { key: 'item', header: 'Item', cell: (line) => <span className="grid"><strong>{line.name || '—'}</strong>{line.details && <small className="text-muted">{line.details}</small>}</span> },
                    { key: 'quantity', header: 'Qty', className: 'whitespace-nowrap', cell: (line) => [line.quantity, line.unit].filter((part) => part !== undefined && part !== '').join(' ') || '—' },
                    { key: 'unit-price', header: 'Unit price', align: 'end', className: 'whitespace-nowrap', cell: (line) => formatMoney(line.unit_price, { currency: detail.currency }) },
                    { key: 'line-total', header: 'Total', align: 'end', className: 'whitespace-nowrap', cell: (line) => formatMoney(line.total, { currency: detail.currency }) },
                  ]}
                />
              </DetailSection>
            </>
          )}
          <button type="button" onClick={() => setSelected(null)} className="mt-4 w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Close</button>
        </Drawer>
      )}
    </DashboardPageLayout>
  );
}
