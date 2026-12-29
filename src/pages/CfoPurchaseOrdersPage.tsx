import { useEffect, useState } from 'react';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { DataTable } from '../components/data/index.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { formatMoney } from '../lib/format/index.ts';
import { Badge } from '../design-system/ui/index.ts';
import { PurchaseOrderSigningPanel } from '../components/procurement/PurchaseOrderSigningPanel.tsx';

export function CfoPurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<PurchaseOrderRecord | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void purchaseOrdersApi.list(controller.signal).then(setOrders).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load purchase orders.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  return <DashboardPageLayout eyebrow="Home / Procurement / Purchase orders" title="Purchase orders" description="View purchase orders available to you." className="cfo-purchase-orders">
    {error && <p role="alert">{error}</p>}
    <DataTable label="Purchase orders" loading={loading} rows={orders} rowKey={order => order.id}
      empty={{ title: error ? 'Purchase orders could not be loaded' : 'No purchase orders available' }}
      columns={[
        { key: 'reference', header: 'PO number', cell: order => order.reference },
        { key: 'supplier', header: 'Supplier', cell: order => order.supplier_name },
        { key: 'requisition', header: 'Request', cell: order => order.requisition_title },
        { key: 'department', header: 'Department', cell: order => order.department_name },
        { key: 'total', header: 'Amount', cell: order => formatMoney(Number(order.total)) },
        { key: 'status', header: 'Supplier dispatch', cell: order => <Badge tone={order.delivery_status === 'SENT' ? 'success' : order.delivery_status === 'FAILED' ? 'danger' : 'warning'} dot>{order.delivery_status === 'SENT' ? 'Sent to supplier' : order.delivery_status === 'FAILED' ? 'Dispatch failed' : order.signing_state === 'PENDING_CFO' ? 'Awaiting your signature' : 'Not sent yet'}</Badge> },
        { key: 'action', header: 'Action', cell: order => <button type="button" onClick={() => setSelected(order)}>Open</button> },
      ]} />
    {selected && <section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-base font-bold">{selected.reference}</h2><p className="text-sm">{selected.supplier_name} · {formatMoney(selected.total, { currency: selected.currency })}</p><PurchaseOrderSigningPanel key={selected.id} order={selected} role="cfo" onChange={(order) => { setSelected(order); setOrders((current) => current.map((item) => item.id === order.id ? order : item)); }} /></section>}
  </DashboardPageLayout>;
}
