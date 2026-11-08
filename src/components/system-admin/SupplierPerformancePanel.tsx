import { useEffect, useState, type FormEvent } from 'react';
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
type FollowUp = {
  id: number;
  supplier: number;
  supplier_name: string;
  action: string;
  due_date: string;
  status: string;
  notes: string;
  added_by: string;
  edited_by: string;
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
    open_follow_ups: number;
  };
  outcomes: { key: string; value: number }[];
  monthly: { month: string; on_time: number; late: number; overdue: number }[];
  suppliers: {
    id: number;
    name: string;
    orders: number;
    delivered: number;
    on_time_rate: number | null;
    late: number;
    overdue: number;
    disputed: number;
  }[];
  orders: {
    id: number;
    reference: string;
    supplier: string;
    dispatched: string;
    expected: string | null;
    delivered: string | null;
    outcome: string;
    verification: string | null;
    problem: string;
  }[];
};
const labels: Record<string, string> = {
  on_time: 'On time',
  late: 'Delivered late',
  overdue: 'Overdue',
  awaiting: 'Awaiting delivery',
  no_date: 'No agreed date',
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  confirmed: 'Confirmed',
  disputed: 'Disputed',
  pending: 'Awaiting confirmation',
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
const blank = () => ({ supplier: '', action: '', due_date: today(), status: 'OPEN', notes: '' });

export function SupplierPerformancePanel({ scope }: { scope: string }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplier, setSupplier] = useState('');
  const [from, setFrom] = useState(firstDate);
  const [to, setTo] = useState(today);
  const [data, setData] = useState<Performance | null>(null);
  const [actions, setActions] = useState<FollowUp[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<ReturnType<typeof blank> | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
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
    setActions([]);
    if (!from || !to) {
      setLoading(false);
      setError('Select both dispatch dates.');
      return () => controller.abort();
    }
    const query = new URLSearchParams({ from, to, school: scope });
    if (supplier) query.set('supplier', supplier);
    void Promise.all([
      request<Performance>(`/api/suppliers/performance/?${query}`, { signal: controller.signal }),
      listRecords<FollowUp>(
        `/api/suppliers/performance/follow-ups/${supplier ? '?supplier=' + supplier : ''}`,
        controller.signal,
      ),
    ])
      .then(([snapshot, followUps]) => {
        if (!controller.signal.aborted) {
          setData(snapshot);
          setActions(followUps);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(message(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [supplier, from, to, scope, revision]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request(`/api/suppliers/performance/follow-ups/${editing ? editing + '/' : ''}`, {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({ ...form, supplier: Number(form.supplier) }),
      });
      setForm(null);
      setEditing(null);
      setNotice('Supplier follow-up saved.');
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(message(reason));
    } finally {
      setSaving(false);
    }
  }
  const chartRows =
    data?.outcomes
      .filter((row) => row.value > 0)
      .map((row) => ({ ...row, name: labels[row.key] })) || [];
  return (
    <section
      className="mt-6 grid min-w-0 gap-5 rounded-xl border border-line bg-panel p-5"
      aria-label="Supplier performance follow-up"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Supplier performance follow-up</h2>
          <p className="mt-1 text-sm text-muted">
            Track actual deliveries, identify issues and record the next action.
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
      {notice && (
        <p role="status" className="rounded border border-emerald-400 p-3">
          {notice}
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
          <section className="min-w-0">
            <h3 className="mb-3 font-semibold">Supplier comparison</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {[
                      'Supplier',
                      'Orders',
                      'Delivered',
                      'On time',
                      'Late',
                      'Overdue',
                      'Disputed',
                    ].map((title) => (
                      <th key={title} className="border-b border-line px-3 py-2">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.suppliers.map((row) => (
                    <tr key={row.id}>
                      <td className="border-b border-line px-3 py-3">
                        <button
                          type="button"
                          className="text-accent"
                          onClick={() => setSupplier(String(row.id))}
                        >
                          {row.name}
                        </button>
                      </td>
                      {[
                        row.orders,
                        row.delivered,
                        rate(row.on_time_rate),
                        row.late,
                        row.overdue,
                        row.disputed,
                      ].map((value, index) => (
                        <td key={index} className="border-b border-line px-3 py-3">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.suppliers.length && (
              <p className="py-4 text-muted">No supplier performance records for these filters.</p>
            )}
          </section>
          <details className="min-w-0 rounded-lg border border-line p-4">
            <summary className="cursor-pointer font-semibold">
              Order evidence · latest {data.orders.length} of {data.summary.orders} dispatched
              orders
            </summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {[
                      'Order',
                      'Supplier',
                      'Dispatched',
                      'Agreed delivery',
                      'Delivered',
                      'Timing',
                      'Verification',
                      'Reported issue',
                    ].map((title) => (
                      <th key={title} className="border-b border-line px-3 py-2">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((row) => (
                    <tr key={row.id}>
                      {[
                        row.reference,
                        row.supplier,
                        row.dispatched,
                        row.expected || 'Not recorded',
                        row.delivered || 'Not recorded',
                        labels[row.outcome],
                        row.verification ? labels[row.verification] : 'Not delivered',
                        row.problem || 'No reported issue',
                      ].map((value, index) => (
                        <td key={index} className="border-b border-line px-3 py-2">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <section className="grid min-w-0 gap-3">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">
              Follow-up actions {data ? `(${data.summary.open_follow_ups} open)` : ''}
            </h3>
            <p className="text-sm text-muted">
              Supplier-wide actions, including past issues outside the date or school filters.
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg bg-accent px-4 py-2 text-white"
            onClick={() => {
              setEditing(null);
              setForm({ ...blank(), supplier });
            }}
          >
            Add follow-up
          </button>
        </header>
        {form && (
          <form
            onSubmit={save}
            className="grid min-w-0 gap-3 rounded-lg border border-accent p-4 sm:grid-cols-2"
          >
            <h4 className="font-semibold sm:col-span-2">
              {editing ? 'Update follow-up' : 'New follow-up'}
            </h4>
            <label className="grid min-w-0 gap-1 text-sm">
              Supplier
              <select
                required
                disabled={Boolean(editing)}
                className="w-full rounded border border-line bg-surface px-3 py-2"
                value={form.supplier}
                onChange={(event) => setForm({ ...form, supplier: event.target.value })}
              >
                <option value="">Select a supplier</option>
                {suppliers.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Due date
              <input
                required
                type="date"
                className="w-full rounded border border-line bg-surface px-3 py-2"
                value={form.due_date}
                onChange={(event) => setForm({ ...form, due_date: event.target.value })}
              />
            </label>
            <label className="grid gap-1 text-sm sm:col-span-2">
              Action to take
              <input
                required
                maxLength={500}
                className="w-full rounded border border-line bg-surface px-3 py-2"
                value={form.action}
                onChange={(event) => setForm({ ...form, action: event.target.value })}
              />
            </label>
            {editing && (
              <label className="grid gap-1 text-sm">
                Progress
                <select
                  className="rounded border border-line bg-surface px-3 py-2"
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value })}
                >
                  {['OPEN', 'IN_PROGRESS', 'RESOLVED'].map((value) => (
                    <option key={value} value={value}>
                      {labels[value]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="grid gap-1 text-sm sm:col-span-2">
              {form.status === 'RESOLVED' ? 'Resolution notes' : 'Follow-up notes'}
              <textarea
                required={form.status === 'RESOLVED'}
                className="w-full rounded border border-line bg-surface px-3 py-2"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
              />
            </label>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button
                disabled={saving}
                className="rounded-lg bg-accent px-4 py-2 text-white"
                type="submit"
              >
                {saving ? 'Saving…' : 'Save follow-up'}
              </button>
              <button
                disabled={saving}
                className="rounded-lg border border-line px-3 py-2"
                type="button"
                onClick={() => setForm(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {['Supplier', 'Action', 'Due date', 'Progress', 'Added by', 'Latest notes', ''].map(
                  (title, index) => (
                    <th key={index} className="border-b border-line px-3 py-2">
                      {title}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {actions.map((row) => (
                <tr key={row.id}>
                  <td className="border-b border-line px-3 py-3">{row.supplier_name}</td>
                  <td className="border-b border-line px-3 py-3">{row.action}</td>
                  <td className="border-b border-line px-3 py-3">
                    {row.due_date}
                    {row.status !== 'RESOLVED' && row.due_date < today() && (
                      <strong className="block text-rose-600">Overdue</strong>
                    )}
                  </td>
                  <td className="border-b border-line px-3 py-3">{labels[row.status]}</td>
                  <td className="border-b border-line px-3 py-3">{row.added_by}</td>
                  <td className="max-w-xs break-words border-b border-line px-3 py-3">
                    {row.notes || 'No notes'}
                    <small className="block text-muted">Last edited by {row.edited_by}</small>
                  </td>
                  <td className="border-b border-line px-3 py-3">
                    <button
                      type="button"
                      className="text-accent"
                      onClick={() => {
                        setEditing(row.id);
                        setForm({
                          supplier: String(row.supplier),
                          action: row.action,
                          due_date: row.due_date,
                          status: row.status,
                          notes: row.notes,
                        });
                      }}
                    >
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!actions.length && !loading && !error && (
          <p className="text-muted">No follow-up actions recorded.</p>
        )}
      </section>
    </section>
  );
}
