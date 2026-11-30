import { useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { DataTable, type DataTableColumn } from '../../design-system/index.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { Input, Select } from '../../design-system/ui/index.ts';

type Supplier = { id: number; name: string };
type SupplierResult = {
  id: number;
  name: string;
  orders: number;
  delivered?: number;
  on_time?: number;
  on_time_rate: number | null;
  late: number;
  overdue: number;
  awaiting?: number;
  no_date?: number;
  no_agreed_date?: number;
  disputed: number;
};
type PerformanceRow = {
  id: number;
  name: string;
  dispatched: number;
  onTime: number;
  deliveredLate: number;
  overdue: number;
  awaiting: number;
  noDate: number;
  disputed: number;
  onTimeRate: string;
};
type Performance = {
  from: string;
  to: string;
  summary: {
    orders: number;
    suppliers: number;
    delivered: number;
    on_time_rate: number | null;
    overdue: number;
    disputed: number;
  };
  outcomes: { key: string; value: number }[];
  monthly: { month: string; on_time: number; late: number; overdue: number }[];
  suppliers: SupplierResult[];
};

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });
const firstDate = () => {
  const date = new Date(today() + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() - 365);
  return date.toISOString().slice(0, 10);
};
const message = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'Supplier performance could not be loaded.';
const outcome = (data: Performance, key: string) =>
  data.outcomes.find((item) => item.key === key)?.value ?? 0;
const rateText = (onTime: number, late: number, suppliedRate: number | null) => {
  if (suppliedRate != null) return `${suppliedRate}%`;
  const deliveredWithDate = onTime + late;
  return deliveredWithDate ? `${Math.round((onTime / deliveredWithDate) * 100)}%` : '—';
};

function toPerformanceRow(supplier: SupplierResult): PerformanceRow {
  const onTime =
    supplier.on_time ??
    (supplier.delivered != null && supplier.on_time_rate != null
      ? Math.round((supplier.delivered * supplier.on_time_rate) / 100)
      : Math.max(0, (supplier.delivered ?? 0) - supplier.late));
  const noDate = supplier.no_date ?? supplier.no_agreed_date ?? 0;
  const awaiting =
    supplier.awaiting ??
    Math.max(0, supplier.orders - onTime - supplier.late - supplier.overdue - noDate);

  return {
    id: supplier.id,
    name: supplier.name,
    dispatched: supplier.orders,
    onTime,
    deliveredLate: supplier.late,
    overdue: supplier.overdue,
    awaiting,
    noDate,
    disputed: supplier.disputed,
    onTimeRate: rateText(onTime, supplier.late, supplier.on_time_rate),
  };
}

export function SupplierPerformancePanel({ scope }: { scope: string }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplier, setSupplier] = useState('');
  const [from, setFrom] = useState(firstDate);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<Performance | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void listRecords<Supplier>('/api/suppliers/', controller.signal)
      .then(setSuppliers)
      .catch((reason) => {
        if (!controller.signal.aborted) setError(message(reason));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    if (!from || !to) {
      setLoading(false);
      setError('Select both dispatch dates.');
      return () => controller.abort();
    }
    const query = new URLSearchParams({ from, to, school: scope });
    if (supplier) query.set('supplier', supplier);
    void request<Performance>(`/api/suppliers/performance/?${query}`, { signal: controller.signal })
      .then((snapshot) => {
        if (!controller.signal.aborted) setData(snapshot);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(message(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [supplier, from, to, scope, revision]);

  const rows = useMemo(
    () =>
      (data?.suppliers ?? [])
        .map(toPerformanceRow)
        .sort((left, right) => left.name.localeCompare(right.name)),
    [data],
  );
  const totals = data
    ? {
        dispatched: data.summary.orders,
        onTime: outcome(data, 'on_time'),
        deliveredLate: outcome(data, 'late'),
        overdue: outcome(data, 'overdue'),
        awaiting: outcome(data, 'awaiting'),
        noDate: outcome(data, 'no_date'),
        disputed: data.summary.disputed,
        onTimeRate: rateText(
          outcome(data, 'on_time'),
          outcome(data, 'late'),
          data.summary.on_time_rate,
        ),
      }
    : null;

  const columns: DataTableColumn<PerformanceRow>[] = [
    { key: 'name', header: 'Supplier', cell: (row) => row.name },
    { key: 'dispatched', header: 'Dispatched', cell: (row) => row.dispatched, align: 'end' },
    { key: 'onTime', header: 'On time', cell: (row) => row.onTime, align: 'end' },
    {
      key: 'deliveredLate',
      header: 'Delivered late',
      cell: (row) => row.deliveredLate,
      align: 'end',
    },
    { key: 'overdue', header: 'Overdue', cell: (row) => row.overdue, align: 'end' },
    { key: 'awaiting', header: 'Awaiting delivery', cell: (row) => row.awaiting, align: 'end' },
    { key: 'noDate', header: 'No agreed date', cell: (row) => row.noDate, align: 'end' },
    { key: 'disputed', header: 'Disputed', cell: (row) => row.disputed, align: 'end' },
    { key: 'onTimeRate', header: 'On-time rate', cell: (row) => row.onTimeRate, align: 'end' },
  ];

  return (
    <section
      className="mb-6 grid min-w-0 gap-5 rounded-xl border border-line bg-panel p-5"
      aria-label="Supplier performance overview"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Supplier performance overview</h2>
          <p className="mt-1 text-sm text-muted">
            Monitor delivery timing and reported issues across suppliers.
          </p>
        </div>
        <button
          type="button"
          className="refresh-action-button"
          disabled={loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          <LuRefreshCw size={16} aria-hidden="true" /> Refresh
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid min-w-0 gap-1 text-sm">
          Supplier
          <Select
            value={supplier}
            onChange={(event) => setSupplier(event.target.value)}
            className="w-full"
          >
            <option value="">All suppliers</option>
            {suppliers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Dispatched from
          <Input
            type="date"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
            className="w-full"
          />
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Dispatched to
          <Input
            type="date"
            value={to}
            min={from}
            max={today()}
            onChange={(event) => setTo(event.target.value)}
            className="w-full"
          />
        </label>
      </div>

      <p className="text-sm text-muted">
        Only dispatched purchase orders count. Delivery timing is measured as of the end date, using
        Uganda dates. On-time rate uses delivered orders with an agreed delivery date. Confirmation
        and dispute status show the current recorded result.
      </p>

      {data && totals && (
        <DataTable
          label="Supplier delivery performance by supplier"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={loading}
          error={error || null}
          onRetry={() => setRevision((value) => value + 1)}
          empty={{ title: 'No dispatched orders in this period.' }}
          totals={[
            {
              key: 'total',
              label: 'Total',
              values: {
                dispatched: totals.dispatched,
                onTime: totals.onTime,
                deliveredLate: totals.deliveredLate,
                overdue: totals.overdue,
                awaiting: totals.awaiting,
                noDate: totals.noDate,
                disputed: totals.disputed,
                onTimeRate: totals.onTimeRate,
              },
            },
          ]}
          minWidthClass="min-w-[1000px]"
          framed={false}
        />
      )}
      {!data && (loading || error) && (
        <DataTable
          label="Supplier delivery performance by supplier"
          columns={columns}
          rows={[]}
          rowKey={(row) => row.id}
          loading={loading}
          error={error || null}
          onRetry={() => setRevision((value) => value + 1)}
          empty={{ title: 'No dispatched orders in this period.' }}
          minWidthClass="min-w-[1000px]"
          framed={false}
        />
      )}
    </section>
  );
}
