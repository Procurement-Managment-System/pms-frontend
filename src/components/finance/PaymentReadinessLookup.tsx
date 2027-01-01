import { useEffect, useRef, useState } from 'react';
import { financeInvoicesApi, type PaymentReadiness } from '../../api/finance/invoices.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import { SearchableSelect } from '../../design-system/ui/index.ts';
import { formatMoney } from '../../lib/format/index.ts';

const receiving: Record<string, string> = { NOT_RECEIVED: 'not received', PARTIALLY_RECEIVED: 'partly received', RECEIVED: 'received' };

/** How an order reads in the picker: everything a person might search for. */
function orderLabel(order: PurchaseOrderRecord) {
  return [order.reference, order.supplier_name, order.requisition_title, formatMoney(order.total),
    order.receiving_status ? receiving[order.receiving_status] : ''].filter(Boolean).join(' · ');
}

export function PaymentReadinessLookup({ onLookup }: { onLookup?: (id: string) => void }) {
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentReadiness | null>(null);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<PurchaseOrderRecord[] | null>(null);
  const [ordersError, setOrdersError] = useState('');
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void purchaseOrdersApi.list(controller.signal)
      .then((items) => { if (!controller.signal.aborted) setOrders(items); })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setOrders([]);
        setOrdersError(reason instanceof Error ? reason.message : 'Purchase orders could not be loaded.');
      });
    return () => controller.abort();
  }, []);

  async function lookup(id: string) {
    if (pending.current || !/^[1-9]\d*$/.test(id)) return;
    pending.current = true;
    setBusy(true); setError(''); setResult(null); onLookup?.('');
    try {
      setResult(await financeInvoicesApi.readiness(id));
      onLookup?.(id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not find this purchase order.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <section className="grid min-w-0 gap-2 rounded-lg border border-line bg-panel p-3">
    <h3 className="font-semibold">Purchase order and payment totals</h3>
    <p className="text-sm text-muted">Search by order number, supplier or request to check its totals and invoices.</p>
    <label className="min-w-0">Purchase order
      <SearchableSelect value={id} disabled={busy || orders === null} searchThreshold={0}
        searchPlaceholder="Search orders, suppliers or requests"
        onChange={(event) => { const value = event.target.value; setId(value); setError(''); setResult(null); onLookup?.(''); void lookup(value); }}>
        <option value="">{orders === null ? 'Loading purchase orders…' : 'Choose a purchase order'}</option>
        {orders?.map((order) => <option key={order.id} value={order.id}>{orderLabel(order)}</option>)}
      </SearchableSelect>
    </label>
    {busy && <p role="status" className="text-sm text-muted">Checking the purchase order…</p>}
    {ordersError && <p role="alert" className="text-sm text-rose-700">{ordersError}</p>}
    {orders && !orders.length && !ordersError && <p className="text-sm text-muted">No purchase orders yet.</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {result && <>
      <dl className="grid gap-2 sm:grid-cols-2">
        {([
          ['Ordered', result.ordered_total], ['Received', result.received_value],
          ['Invoiced', result.invoiced_total_recorded], ['Verified invoices', result.invoiced_total_verified],
          ['Paid', result.paid_total], ['Remaining payable', result.remaining_payable],
        ] as const).map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{formatMoney(amount)}</dd></div>)}
      </dl>
      {result.valuation_warnings.map((warning) => <p key={warning} className="break-words text-sm">{warning}</p>)}
      <h4 className="font-semibold">Invoices for this order</h4>
      {result.invoices.length
        ? <ul className="grid gap-1">{result.invoices.map((invoice) =>
          <li key={invoice.id}>{invoice.invoice_number} · {formatMoney(invoice.amount)} · {invoice.status.toLowerCase().replaceAll('_', ' ')}</li>)}</ul>
        : <p>No invoices recorded for this order.</p>}
    </>}
  </section>;
}
