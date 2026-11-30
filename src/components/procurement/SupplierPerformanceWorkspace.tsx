import { useEffect, useMemo, useState } from 'react';
import { csvCell } from '../../api/reports/spreadsheetCells.ts';
import {
  purchaseOrdersApi,
  type PurchaseOrderRecord,
} from '../../api/procurement/purchaseOrders.ts';

type PerformanceSupplier = {
  id: string;
  name: string;
};

type SupplierDeliveryMetrics = {
  id: string;
  name: string;
  dispatched: number;
  onTime: number;
  deliveredLate: number;
  overdue: number;
  awaitingDelivery: number;
  noAgreedDate: number;
  disputed: number;
};

const asDate = (value: string | null | undefined) => value?.slice(0, 10) || '';
const todayInUganda = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });

function summarizeOrders(suppliers: PerformanceSupplier[], orders: PurchaseOrderRecord[]) {
  const supplierMap = new Map<string, SupplierDeliveryMetrics>();
  for (const supplier of suppliers) {
    supplierMap.set(String(supplier.id), {
      id: String(supplier.id),
      name: supplier.name,
      dispatched: 0,
      onTime: 0,
      deliveredLate: 0,
      overdue: 0,
      awaitingDelivery: 0,
      noAgreedDate: 0,
      disputed: 0,
    });
  }

  for (const order of orders) {
    if (!order.dispatched_at) continue;
    const id = String(order.supplier);
    const metrics = supplierMap.get(id) || {
      id,
      name: order.supplier_name || 'Unknown supplier',
      dispatched: 0,
      onTime: 0,
      deliveredLate: 0,
      overdue: 0,
      awaitingDelivery: 0,
      noAgreedDate: 0,
      disputed: 0,
    };
    supplierMap.set(id, metrics);
    metrics.dispatched += 1;

    const agreedDate = asDate(order.expected_delivery_date);
    const actualDate = asDate(order.latest_delivery_update?.actual_date);
    const delivered =
      order.latest_delivery_update?.status === 'DELIVERED' || order.receiving_status === 'RECEIVED';
    if (!agreedDate) {
      metrics.noAgreedDate += 1;
    } else if (delivered && actualDate) {
      if (actualDate <= agreedDate) metrics.onTime += 1;
      else metrics.deliveredLate += 1;
    } else if (!delivered && agreedDate < todayInUganda()) {
      metrics.overdue += 1;
    } else if (!delivered) {
      metrics.awaitingDelivery += 1;
    }

    if (order.status === 'DISPUTED') metrics.disputed += 1;
  }

  return [...supplierMap.values()]
    .filter((supplier) => supplier.dispatched > 0)
    .sort((left, right) => left.name.localeCompare(right.name));
}

const columns = [
  { key: 'dispatched', label: 'Dispatched' },
  { key: 'onTime', label: 'On time' },
  { key: 'deliveredLate', label: 'Delivered late' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'awaitingDelivery', label: 'Awaiting delivery' },
  { key: 'noAgreedDate', label: 'No agreed date' },
  { key: 'disputed', label: 'Disputed' },
] as const;

function onTimeRate(onTime: number, deliveredLate: number) {
  const deliveredWithDate = onTime + deliveredLate;
  return deliveredWithDate ? `${Math.round((onTime / deliveredWithDate) * 100)}%` : '—';
}

export function SupplierPerformanceWorkspace({ suppliers }: { suppliers: PerformanceSupplier[] }) {
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const rows = useMemo(() => summarizeOrders(suppliers, orders), [suppliers, orders]);
  const totals = useMemo(
    () =>
      rows.reduce(
        (total, row) => ({
          dispatched: total.dispatched + row.dispatched,
          onTime: total.onTime + row.onTime,
          deliveredLate: total.deliveredLate + row.deliveredLate,
          overdue: total.overdue + row.overdue,
          awaitingDelivery: total.awaitingDelivery + row.awaitingDelivery,
          noAgreedDate: total.noAgreedDate + row.noAgreedDate,
          disputed: total.disputed + row.disputed,
        }),
        {
          dispatched: 0,
          onTime: 0,
          deliveredLate: 0,
          overdue: 0,
          awaitingDelivery: 0,
          noAgreedDate: 0,
          disputed: 0,
        },
      ),
    [rows],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void purchaseOrdersApi
      .list(controller.signal)
      .then((records) => {
        if (!controller.signal.aborted) setOrders(records);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Supplier delivery performance could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  function exportPerformance() {
    const headers = ['Supplier', ...columns.map((column) => column.label), 'On-time rate'];
    const csvRows = [
      headers,
      ...rows.map((row) => [
        row.name,
        ...columns.map((column) => row[column.key]),
        onTimeRate(row.onTime, row.deliveredLate),
      ]),
    ];
    csvRows.push([
      'Total',
      ...columns.map((column) => totals[column.key]),
      onTimeRate(totals.onTime, totals.deliveredLate),
    ]);
    const csv = csvRows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'supplier-performance.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="grid min-w-0 gap-3" aria-label="Supplier delivery performance">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="mb-0 mt-1 text-lg font-bold text-content">Supplier Performance</h2>
          <p className="mb-0 mt-0.5 text-xs text-muted">
            Delivery status and on-time rates for dispatched purchase orders.
          </p>
        </div>
        <button
          type="button"
          onClick={exportPerformance}
          disabled={loading || !!error}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[10px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Export
        </button>
      </header>

      {error && (
        <p
          role="alert"
          className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {loading && (
        <p role="status" className="m-0 py-8 text-center text-sm text-muted">
          Loading supplier performance…
        </p>
      )}
      {!loading && !error && (
        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table
            className="w-full min-w-[780px] border-collapse text-left text-xs"
            aria-label="Supplier delivery performance by supplier"
          >
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className="px-3 py-3 font-semibold">
                  Supplier
                </th>
                {columns.map((column) => (
                  <th key={column.key} scope="col" className="px-3 py-3 font-semibold">
                    {column.label}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3 font-semibold">
                  On-time rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="max-w-48 px-3 py-3 font-medium text-content">
                    {row.name}
                  </th>
                  {columns.map((column) => (
                    <td key={column.key} className="px-3 py-3 tabular-nums text-content">
                      {row[column.key]}
                    </td>
                  ))}
                  <td className="px-3 py-3 tabular-nums text-content">
                    {onTimeRate(row.onTime, row.deliveredLate)}
                  </td>
                </tr>
              ))}
              {rows.length > 0 && (
                <tr className="border-t border-line font-bold text-content">
                  <th scope="row" className="px-3 py-3">
                    Total
                  </th>
                  {columns.map((column) => (
                    <td key={column.key} className="px-3 py-3 tabular-nums">
                      {totals[column.key]}
                    </td>
                  ))}
                  <td className="px-3 py-3 tabular-nums">
                    {onTimeRate(totals.onTime, totals.deliveredLate)}
                  </td>
                </tr>
              )}
              {!rows.length && (
                <tr>
                  <td colSpan={columns.length + 2} className="px-4 py-10 text-center text-muted">
                    No dispatched purchase orders are available for supplier performance.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="m-0 text-[11px] leading-5 text-muted">
        On-time rate is on-time deliveries divided by deliveries with an agreed date. Disputed
        orders are counted separately and may also appear in a delivery timing column.
      </p>
    </section>
  );
}
