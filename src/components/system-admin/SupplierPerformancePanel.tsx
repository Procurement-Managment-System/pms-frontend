import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { request } from '../../api/client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

type Supplier = { id: number; name: string };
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
};
const labels: Record<string, string> = {
  on_time: 'On time',
  late: 'Delivered late',
  overdue: 'Overdue',
  awaiting: 'Awaiting delivery',
  no_date: 'No agreed date',
};
const colours = ['#49c77c', '#d9ad0d', '#ea6181', '#7860ec', '#8c96ac'];
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });
const firstDate = () => {
  const date = new Date(today() + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() - 365);
  return date.toISOString().slice(0, 10);
};
const rate = (value: number | null) => (value == null ? 'Not available' : `${value}%`);
const message = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'Supplier performance could not be loaded.';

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
  const chartRows =
    data?.outcomes
      .filter((row) => row.value > 0)
      .map((row) => ({ ...row, name: labels[row.key] })) || [];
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
          className="rounded-lg border border-line px-3 py-2"
          disabled={loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          Refresh performance
        </button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid min-w-0 gap-1 text-sm">
          Supplier
          <select
            className="w-full rounded border border-line bg-surface px-3 py-2"
            value={supplier}
            onChange={(event) => setSupplier(event.target.value)}
          >
            <option value="">All suppliers</option>
            {suppliers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Dispatched from
          <input
            className="w-full rounded border border-line bg-surface px-3 py-2"
            type="date"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Dispatched to
          <input
            className="w-full rounded border border-line bg-surface px-3 py-2"
            type="date"
            value={to}
            min={from}
            max={today()}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </div>
      <p className="text-sm text-muted">
        Only dispatched purchase orders count. Delivery timing is measured as of the end date, using
        Uganda dates. On-time rate uses delivered orders with an agreed delivery date. Confirmation
        and dispute status show the current recorded result.
      </p>
      {error && (
        <p role="alert" className="rounded border border-rose-400 p-3">
          {error}
        </p>
      )}
      {loading && <p role="status">Loading performance…</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Dispatched orders', data.summary.orders],
              ['On-time delivery', rate(data.summary.on_time_rate)],
              ['Overdue deliveries', data.summary.overdue],
              ['Disputed deliveries', data.summary.disputed],
            ].map(([title, value]) => (
              <div key={title} className="rounded-xl border border-line bg-surface p-4">
                <span className="block text-sm text-muted">{title}</span>
                <strong className="mt-2 block text-xl">{value}</strong>
              </div>
            ))}
          </div>
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            <section className="min-w-0 rounded-xl border border-line p-4">
              <h3 className="font-semibold">Delivery outcomes</h3>
              {chartRows.length ? (
                <div className="h-64 min-w-0" role="img" aria-label="Delivery outcomes chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartRows}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="55%"
                        outerRadius="80%"
                      >
                        {chartRows.map((row) => (
                          <Cell
                            key={row.key}
                            fill={colours[data.outcomes.findIndex((item) => item.key === row.key)]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-12 text-center text-muted">No dispatched orders in this period.</p>
              )}
              <ul className="grid gap-2 sm:grid-cols-2">
                {data.outcomes.map((row, index) => (
                  <li key={row.key} className="flex items-center gap-2 text-sm">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: colours[index] }}
                    />
                    {labels[row.key]} <strong className="ml-auto">{row.value}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section className="min-w-0 rounded-xl border border-line p-4">
              <h3 className="font-semibold">Delivery results by order month</h3>
              <p className="mt-1 text-sm text-muted">
                Compare delivery timing for each month's dispatched orders.
              </p>
              {data.summary.orders ? (
                <div
                  className="mt-4 h-72 min-w-0"
                  role="img"
                  aria-label="Monthly delivery performance chart"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthly}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} width={30} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="on_time" stackId="timing" name="On time" fill={colours[0]} />
                      <Bar
                        dataKey="late"
                        stackId="timing"
                        name="Delivered late"
                        fill={colours[1]}
                      />
                      <Bar dataKey="overdue" stackId="timing" name="Overdue" fill={colours[2]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-12 text-center text-muted">No delivery results to compare yet.</p>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
