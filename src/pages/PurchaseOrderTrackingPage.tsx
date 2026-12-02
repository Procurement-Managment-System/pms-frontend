import { useEffect, useMemo, useState } from 'react';
import { LuCircleAlert, LuCircleCheck, LuRefreshCw, LuTruck } from 'react-icons/lu';
import { purchaseOrdersApi, type PurchaseOrderDeliveryUpdate, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { DataTable } from '../components/data/index.ts';
import { Badge, SearchInput, type BadgeTone } from '../design-system/ui/index.ts';
import { formatDate, formatDateTime, formatMoney } from '../lib/format/index.ts';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';
import { orderStage, type PurchaseOrderStage as Stage } from '../lib/procurement/purchaseOrderStage.ts';
import { PurchaseOrderSigningPanel } from '../components/procurement/PurchaseOrderSigningPanel.tsx';
import { PurchaseOrderDispatchPanel } from '../components/procurement/PurchaseOrderDispatchPanel.tsx';

const deliveryLabels: Record<string, string> = {
  SCHEDULED: 'Scheduled', DISPATCHED: 'Dispatched', IN_TRANSIT: 'In transit', DELAYED: 'Delayed', DELIVERED: 'Delivered',
};

function statusBadge(order: PurchaseOrderRecord): { label: string; tone: BadgeTone } {
  switch (order.status) {
    case 'DISPUTED': return { label: 'Disputed', tone: 'danger' };
    case 'RECEIVED': return { label: 'Received', tone: 'success' };
    case 'PARTIALLY_RECEIVED': return { label: 'Partly received', tone: 'info' };
    case 'ACKNOWLEDGED': return { label: 'Acknowledged', tone: 'success' };
    case 'DISPATCHED': return { label: 'Sent', tone: 'info' };
    default: return order.delivery_status === 'FAILED' ? { label: 'Send failed', tone: 'danger' } : { label: 'Not sent', tone: 'warning' };
  }
}

export function PurchaseOrderTrackingPage({ navigate }: { navigate: Navigate }) {
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [stage, setStage] = useState<Stage>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [updates, setUpdates] = useState<PurchaseOrderDeliveryUpdate[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(false);
  const [updatesError, setUpdatesError] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void purchaseOrdersApi.list(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        const sorted = [...items].sort((a, b) => new Date(b.generated_at).getTime() - new Date(a.generated_at).getTime());
        setOrders(sorted);
        setSelectedId((current) => current && sorted.some((item) => item.id === current) ? current : null);
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Purchase orders could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    setUpdates([]); setUpdatesError('');
    if (selectedId === null) return;
    const controller = new AbortController();
    setUpdatesLoading(true);
    void purchaseOrdersApi.deliveryUpdates(selectedId, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setUpdates(items); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setUpdatesError(reason instanceof Error ? reason.message : 'Delivery updates could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setUpdatesLoading(false); });
    return () => controller.abort();
  }, [selectedId]);

  const counts = useMemo(() => {
    const result: Record<Stage, number> = { All: orders.length, 'Not sent': 0, 'Send failed': 0, 'With supplier': 0, Delayed: 0, Receiving: 0, Disputed: 0 };
    for (const order of orders) result[orderStage(order)] += 1;
    return result;
  }, [orders]);

  const term = search.trim().toLowerCase();
  const rows = orders.filter((order) => (stage === 'All' || orderStage(order) === stage)
    && (!term || `${order.reference} ${order.supplier_name} ${order.requisition_title} ${requestCode(order.requisition)} ${order.department_name}`.toLowerCase().includes(term)));
  const selected = orders.find((order) => order.id === selectedId) ?? null;

  async function send(order: PurchaseOrderRecord, recipients: number[]) {
    setSending(true); setNotice(''); setError('');
    try {
      const saved = await purchaseOrdersApi.dispatch(order.id, recipients);
      setOrders((current) => current.map((item) => item.id === saved.id ? saved : item));
      setNotice(saved.delivery_status === 'SENT' ? `${saved.reference} was sent to ${saved.supplier_name}.` : saved.delivery_status === 'FAILED' ? `${saved.reference} could not be sent. ${saved.last_error || ''}`.trim() : `${saved.reference} is queued for delivery. Refresh to check its status.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The purchase order could not be sent.');
    } finally {
      setSending(false);
    }
  }

  const stages: Stage[] = ['All', 'Not sent', 'Send failed', 'With supplier', 'Delayed', 'Receiving', 'Disputed'];

  return (
    <DashboardPageLayout
      eyebrow="Procurement / Purchase Orders / Tracking"
      title="Purchase Order Tracking"
      description="Follow each purchase order from issue to the supplier through delivery and receipt."
      className="procurement-purchase-orders"
      controls={<div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setReloadKey((value) => value + 1)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2.5 text-xs font-semibold text-content hover:bg-surface disabled:opacity-60"><LuRefreshCw size={13} aria-hidden="true"/>Refresh</button>
        <button type="button" onClick={() => navigate('Purchase Orders')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to purchase orders</button>
      </div>}
    >
      {notice && <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCircleCheck size={16}/>{notice}</div>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
        <DataTable
          label="Purchase orders"
          minWidthClass="min-w-150"
          loading={loading}
          error={error || null}
          onRetry={() => setReloadKey((value) => value + 1)}
          toolbar={<div className="grid gap-3">
            <SearchInput value={search} onValueChange={setSearch} placeholder="Search by PO, supplier, request…" aria-label="Search purchase orders" />
            <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Purchase order stage">
              {stages.map((item) => <button key={item} type="button" role="tab" aria-selected={stage === item} onClick={() => setStage(item)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${stage === item ? 'border-accent text-accent' : 'border-transparent text-muted hover:border-accent/50 hover:text-accent'}`}>{item} <span className="ml-1 text-[10px]">({counts[item]})</span></button>)}
            </div>
          </div>}
          rows={rows}
          rowKey={(order) => order.id}
          activeRow={{ activeKey: selectedId, onActivate: (order) => setSelectedId(order.id) }}
          empty={{ title: orders.length ? 'No purchase orders at this stage.' : 'No purchase orders yet.', description: orders.length ? undefined : 'Orders appear here after you generate them from an award or single-source decision.' }}
          summary={`${rows.length} purchase order${rows.length === 1 ? '' : 's'}`}
          columns={[
            { key: 'reference', header: 'PO', className: 'whitespace-nowrap', cell: (order) => <><strong className="block">{order.reference}</strong><span className="text-[10px] text-muted">{requestCode(order.requisition)}</span></> },
            { key: 'supplier', header: 'Supplier', className: 'min-w-32', cell: (order) => order.supplier_name },
            { key: 'total', header: 'Total', align: 'end', className: 'whitespace-nowrap', cell: (order) => formatMoney(order.total, { currency: order.currency }) },
            { key: 'status', header: 'Status', cell: (order) => { const badge = statusBadge(order); return <Badge tone={badge.tone}>{badge.label}</Badge>; } },
            { key: 'delivery', header: 'Delivery', className: 'text-muted', cell: (order) => order.latest_delivery_update ? `${deliveryLabels[order.latest_delivery_update.status] ?? order.latest_delivery_update.status}${order.latest_delivery_update.expected_date ? ` · due ${formatDate(order.latest_delivery_update.expected_date)}` : ''}` : order.expected_delivery_date ? `Due ${formatDate(order.expected_delivery_date)}` : '—' },
            { key: 'action', header: 'Action', cell: (order) => <button type="button" onClick={() => setSelectedId(order.id)} className="text-xs font-semibold text-accent hover:underline" aria-label={`Track ${order.reference}`}>Track</button> },
          ]}
        />

        <aside className="space-y-4 rounded-xl border border-line bg-panel p-4" aria-label="Order tracking details">
          {!selected ? <div className="py-10 text-center"><LuTruck className="mx-auto text-muted" size={26}/><p className="mb-0 mt-2 text-sm font-semibold">Select a purchase order</p><p className="mb-0 mt-1 text-xs text-muted">Its sending, acknowledgement and delivery history appear here.</p></div> : <>
            <header>
              <p className="m-0 text-xs font-semibold text-accent">{selected.reference} · {requestCode(selected.requisition)}</p>
              <h2 className="mb-0 mt-1 text-base font-bold">{selected.supplier_name}</h2>
              <p className="mb-0 mt-1 text-xs text-muted">{selected.requisition_title}{selected.department_name ? ` · ${selected.department_name}` : ''} · {formatMoney(selected.total, { currency: selected.currency })}</p>
            </header>
            <PurchaseOrderSigningPanel order={selected} role="procurement" onChange={(order) => setOrders((current) => current.map((item) => item.id === order.id ? order : item))} />

            {selected.delivery_status !== 'SENT' && <div className={`rounded-lg border p-3 text-sm ${selected.delivery_status === 'FAILED' ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200' : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200'}`}>
              <p className="m-0 flex items-start gap-2"><LuCircleAlert className="mt-0.5 shrink-0" size={15}/>{selected.delivery_status === 'FAILED' ? `Sending failed after ${selected.delivery_attempts} attempt${selected.delivery_attempts === 1 ? '' : 's'}.${selected.last_error ? ` ${selected.last_error}` : ''}` : 'This order has not been sent to the supplier yet.'}</p>
              {selected.signing_state === 'SIGNED' && <PurchaseOrderDispatchPanel key={selected.id} order={selected} busy={sending} onSend={(recipients) => void send(selected, recipients)} />}
            </div>}

            <section>
              <h3 className="mb-2 mt-0 text-sm font-bold">Progress</h3>
              <ol className="m-0 grid list-none gap-3 p-0 text-xs">
                <TimelineItem done title="Purchase order generated" detail={formatDateTime(selected.generated_at)} />
                <TimelineItem done={selected.delivery_status === 'SENT'} title="Sent to supplier" detail={selected.dispatched_at ? `${formatDateTime(selected.dispatched_at)} · ${selected.supplier_email}` : 'Not yet'} />
                <TimelineItem done={['ACKNOWLEDGED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(selected.status)} warn={selected.status === 'DISPUTED'} title={selected.status === 'DISPUTED' ? 'Disputed by supplier' : 'Acknowledged by supplier'} detail={selected.status === 'DISPUTED' ? 'Contact the supplier to resolve the dispute.' : ['ACKNOWLEDGED', 'PARTIALLY_RECEIVED', 'RECEIVED'].includes(selected.status) ? 'Supplier confirmed the order' : 'Waiting for the supplier'} />
                <TimelineItem done={selected.status === 'RECEIVED'} title={selected.status === 'PARTIALLY_RECEIVED' ? 'Partly received by stores' : 'Received by stores'} detail={selected.status === 'RECEIVED' ? 'All items received' : selected.status === 'PARTIALLY_RECEIVED' ? 'Some items are still outstanding' : 'Not yet'} />
              </ol>
            </section>

            <section>
              <h3 className="mb-2 mt-0 text-sm font-bold">Delivery updates</h3>
              {updatesLoading ? <p role="status" className="m-0 text-xs text-muted">Loading delivery updates…</p> : updatesError ? <p role="alert" className="m-0 text-xs text-rose-700 dark:text-rose-300">{updatesError}</p> : updates.length === 0 ? <p className="m-0 text-xs text-muted">The supplier hasn’t posted any delivery updates yet.</p> : <ol className="m-0 grid list-none gap-3 p-0">{updates.map((update) => <li key={update.id} className="rounded-lg border border-line bg-surface p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2"><Badge tone={update.status === 'DELAYED' ? 'warning' : update.status === 'DELIVERED' ? 'success' : 'info'}>{deliveryLabels[update.status] ?? update.status}</Badge><span className="text-muted">{formatDateTime(update.created_at)}</span></div>
                {(update.expected_date || update.actual_date) && <p className="mb-0 mt-2">{update.actual_date ? `Delivered ${formatDate(update.actual_date)}` : `Expected ${formatDate(update.expected_date)}`}</p>}
                {update.carrier_or_reference && <p className="mb-0 mt-1 text-muted">Carrier / reference: {update.carrier_or_reference}</p>}
                {update.delay_reason && <p className="mb-0 mt-1 text-amber-700 dark:text-amber-300">Delay: {update.delay_reason}</p>}
                {update.note && <p className="mb-0 mt-1 whitespace-pre-wrap text-muted">{update.note}</p>}
              </li>)}</ol>}
            </section>
          </>}
        </aside>
      </div>
    </DashboardPageLayout>
  );
}

function TimelineItem({ done, warn = false, title, detail }: { done: boolean; warn?: boolean; title: string; detail: string }) {
  return <li className="flex gap-2.5">
    <span className={`mt-1 size-2.5 shrink-0 rounded-full ${warn ? 'bg-rose-500' : done ? 'bg-emerald-500' : 'bg-muted/30'}`} aria-hidden="true"/>
    <div><strong className="block text-content">{title}</strong><span className="text-muted">{detail}</span><span className="sr-only">{warn ? ' (problem)' : done ? ' (done)' : ' (pending)'}</span></div>
  </li>;
}
