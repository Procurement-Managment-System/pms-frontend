import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import { Badge } from '../../design-system/ui/Badge/index.ts';
import { formatBudgetDecimal as money } from '../../utils/budgets/budgetDecimal.ts';
import '../../styles/budget-holder/item-budgets.css';

type ItemBudget = {
  section_name?: string; shared_department?: boolean;
  id: number; school: string; department: string; cost_center: string; category: string;
  item: string; item_code: string; unit: string; unit_cost: string; maximum_quantity: string;
  start_date: string; end_date: string; allocated: string; reserved: string; spent: string;
  available: string; usage_percent: string; status: 'normal' | 'high_usage' | 'out_of_budget';
  quantity_used: string; quantity_available: string;
  spent_3_months: string; spent_6_months: string; spent_12_months: string;
};
type Result = { count: number; next: string | null; previous: string | null; results: ItemBudget[] };
const labels = { normal: 'Within budget', high_usage: 'High usage', out_of_budget: 'Out of budget' };

export function ItemBudgetsTable({ financialYear, department, school, budgetPeriod }: { financialYear?: number; department?: string; school?: string; budgetPeriod?: string }) {
  const [status, setStatus] = useState('');
  const [months, setMonths] = useState<0 | 3 | 6 | 12>(0);
  const [search, setSearch] = useState('');
  const filterKey = [financialYear, department, school, budgetPeriod, status, search].join(':');
  const [pagination, setPagination] = useState({ key: '', page: 1 });
  const page = pagination.key === filterKey ? pagination.page : 1;
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      const params = new URLSearchParams({ page: String(page), status, search });
      if (financialYear) params.set('financial_year', String(financialYear));
      if (department) params.set('department', department);
      if (school) params.set('school', school);
      if (budgetPeriod) params.set('budget_period', budgetPeriod);
      void request<Result>(`/api/budget-items/?${params}`, { signal: controller.signal })
        .then((result) => { if (!controller.signal.aborted) setData(result); })
        .catch(() => { if (!controller.signal.aborted) { setData(null); setError('Could not load item budgets.'); } })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [financialYear, department, school, budgetPeriod, status, search, page, revision]);
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener('greenhill:records-changed', refresh);
    return () => window.removeEventListener('greenhill:records-changed', refresh);
  }, []);
  return <section className="item-budgets" aria-label="Item budgets" aria-busy={loading}>
    <header><h2>Item budgets</h2><button type="button" onClick={() => setRevision((value) => value + 1)} disabled={loading}>Refresh</button></header>
    <div className="item-budget-tabs" aria-label="Budget status">
      {(['', 'high_usage', 'out_of_budget'] as const).map((value) => <button type="button" key={value} aria-pressed={status === value} onClick={() => setStatus(value)}>{value ? labels[value] : 'All'}</button>)}
    </div>
    <div className="item-budget-tools">
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search budgets" aria-label="Search item budgets" />
      <div className="item-budget-tabs" aria-label="Spending period">{([0, 3, 6, 12] as const).map((value) => <button type="button" key={value} aria-pressed={months === value} onClick={() => setMonths(value)}>{value ? `${value} months` : 'Total'}</button>)}</div>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="item-budget-scroll"><table><caption className="sr-only">Approved item budgets. Amounts in UGX. Month filters show payments ending today.</caption><thead><tr>
      <th>Item</th><th>Cost centre</th><th>Unit cost</th><th>Max. quantity</th><th>Allocated</th><th>Reserved</th><th>Spent {months ? `(${months}m)` : ''}</th><th>Available</th><th>Usage</th>
    </tr></thead><tbody>{!loading && data?.results.map((row) => <tr key={row.id}>
      <td><strong>{row.item}</strong><small>{row.item_code} · {row.category}</small><small>{row.shared_department ? 'Shared department' : [row.school, row.section_name].filter(Boolean).join(' / ')} · {row.department}</small><details><summary>Period</summary><small>{row.start_date} – {row.end_date}</small></details></td>
      <td>{row.cost_center}</td><td>{money(row.unit_cost)}</td><td>{money(row.maximum_quantity, 3)} {row.unit}<small>{money(row.quantity_used, 3)} used</small></td><td>{money(row.allocated)}</td><td>{money(row.reserved)}</td>
      <td>{money(months === 3 ? row.spent_3_months : months === 6 ? row.spent_6_months : months === 12 ? row.spent_12_months : row.spent)}</td><td>{money(row.available)}</td>
      <td><Badge tone={row.status === 'normal' ? 'success' : row.status === 'high_usage' ? 'warning' : 'danger'}>{labels[row.status]}</Badge><small>{money(row.usage_percent)}%</small></td>
    </tr>)}{(loading || (!error && !data?.results.length)) && <tr><td colSpan={9}>{loading ? 'Loading…' : 'No item budgets.'}</td></tr>}</tbody></table></div>
    <footer><span>{data?.count ?? 0} items · UGX</span><div><button type="button" disabled={loading || !data?.previous} onClick={() => setPagination({ key: filterKey, page: page - 1 })}>Previous</button><span>Page {page}</span><button type="button" disabled={loading || !data?.next} onClick={() => setPagination({ key: filterKey, page: page + 1 })}>Next</button></div></footer>
  </section>;
}
