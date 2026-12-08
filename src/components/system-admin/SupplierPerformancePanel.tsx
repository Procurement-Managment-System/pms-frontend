import { useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import {
  DataTable,
  SearchInput,
  SearchableSelect,
  type DataTableColumn,
} from '../../design-system/index.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { Input } from '../../design-system/ui/index.ts';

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
const statusFields = {
  'On time': 'onTime',
  'Delivered late': 'deliveredLate',
  Overdue: 'overdue',
  'Awaiting delivery': 'awaiting',
  'No agreed date': 'noDate',
  Disputed: 'disputed',
} as const;
type PerformanceStatus = keyof typeof statusFields;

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
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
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
  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const statusField = status in statusFields ? statusFields[status as PerformanceStatus] : null;
    return rows.filter((row) => {
      const matchesQuery =
        !normalizedQuery || row.name.toLocaleLowerCase().includes(normalizedQuery);
      const matchesStatus = !statusField || row[statusField] > 0;
      return matchesQuery && matchesStatus;
    });
  }, [query, rows, status]);
  const totals = useMemo(() => {
    if (!data) return null;
    if (query.trim() || status !== 'All statuses') {
      const sum = filteredRows.reduce(
        (total, row) => ({
          dispatched: total.dispatched + row.dispatched,
          onTime: total.onTime + row.onTime,
          deliveredLate: total.deliveredLate + row.deliveredLate,
          overdue: total.overdue + row.overdue,
          awaiting: total.awaiting + row.awaiting,
          noDate: total.noDate + row.noDate,
          disputed: total.disputed + row.disputed,
        }),
        {
          dispatched: 0,
          onTime: 0,
          deliveredLate: 0,
          overdue: 0,
          awaiting: 0,
          noDate: 0,
          disputed: 0,
        },
      );
      return { ...sum, onTimeRate: rateText(sum.onTime, sum.deliveredLate, null) };
    }
    return {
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
    };
  }, [data, filteredRows, query, status]);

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
          <h2 className="text-lg font-semibold">Supplier performance</h2>
          <p className="mt-1 text-sm text-muted">
            Dispatched orders, delivery outcomes and on-time rates by supplier.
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

      <DataTable
        label="Supplier delivery performance by supplier"
        columns={columns}
        rows={filteredRows}
        rowKey={(row) => row.id}
        toolbar={
          <div className="flex min-w-0 flex-wrap items-end justify-between gap-3">
            <div className="w-full min-w-56 max-w-[420px] shrink-0">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search performance..."
                aria-label="Search supplier performance"
                className="w-full"
              />
            </div>
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              <label className="grid min-w-36 gap-1 text-sm">
                Status
                <SearchableSelect
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  aria-label="Filter performance status"
                >
                  <option>All statuses</option>
                  {Object.keys(statusFields).map((label) => (
                    <option key={label}>{label}</option>
                  ))}
                </SearchableSelect>
              </label>
              <label className="grid min-w-40 gap-1 text-sm">
                Supplier
                <SearchableSelect
                  value={supplier}
                  onChange={(event) => setSupplier(event.target.value)}
                  aria-label="Filter supplier"
                >
                  <option value="">All suppliers</option>
                  {suppliers.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
              <label className="grid min-w-36 gap-1 text-sm">
                Dispatched from
                <Input
                  type="date"
                  value={from}
                  max={to}
                  onChange={(event) => setFrom(event.target.value)}
                  className="w-full"
                />
              </label>
              <label className="grid min-w-36 gap-1 text-sm">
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
          </div>
        }
        loading={loading}
        error={error || null}
        onRetry={() => setRevision((value) => value + 1)}
        empty={{
          title:
            query || status !== 'All statuses'
              ? 'No suppliers match these filters.'
              : 'No dispatched orders in this period.',
        }}
        totals={
          totals
            ? [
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
              ]
            : undefined
        }
        minWidthClass="min-w-[1000px]"
        framed={false}
        className="supplier-performance-table"
      />
    </section>
  );
}
