import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import { Badge } from '../../design-system/ui/Badge/index.ts';
import { DataTable, type DataTableColumn } from '../../components/data/index.ts';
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
  const rows = data?.results ?? [];
  const columns: DataTableColumn<ItemBudget>[] = [
    { key: 'item', header: 'Item', cell: (row) => <span className="flex min-w-0 flex-col"><strong className="font-semibold">{row.item}</strong><small>{row.item_code} · {row.category}</small><small>{row.shared_department ? 'Shared department' : [row.school, row.section_name].filter(Boolean).join(' / ')} · {row.department}</small><small>{row.start_date} – {row.end_date}</small></span> },
    { key: 'cost_center', header: 'Cost centre', cell: (row) => row.cost_center },
    { key: 'unit_cost', header: 'Unit cost', align: 'end', className: 'whitespace-nowrap', cell: (row) => money(row.unit_cost) },
    { key: 'maximum_quantity', header: 'Max. quantity', align: 'end', className: 'whitespace-nowrap', cell: (row) => <>{money(row.maximum_quantity, 3)} {row.unit}<small>{money(row.quantity_used, 3)} used</small></> },
    { key: 'allocated', header: 'Allocated', align: 'end', className: 'whitespace-nowrap', cell: (row) => money(row.allocated) },
    { key: 'reserved', header: 'Reserved', align: 'end', className: 'whitespace-nowrap', cell: (row) => money(row.reserved) },
    { key: 'spent', header: `Spent${months ? ` (${months}m)` : ''}`, align: 'end', className: 'whitespace-nowrap', cell: (row) => money(months === 3 ? row.spent_3_months : months === 6 ? row.spent_6_months : months === 12 ? row.spent_12_months : row.spent) },
    { key: 'available', header: 'Available', align: 'end', className: 'whitespace-nowrap', cell: (row) => money(row.available) },
    { key: 'usage', header: 'Usage', cell: (row) => <><Badge tone={row.status === 'normal' ? 'success' : row.status === 'high_usage' ? 'warning' : 'danger'}>{labels[row.status]}</Badge><small>{money(row.usage_percent)}%</small></> },
  ];
  const pageCount = Math.max(page, data?.next ? page + 1 : page);
  const summary = `${data?.count ?? 0} items · UGX`;

  return <section className="item-budgets list-table-panel" aria-label="Item budgets" aria-busy={loading}>
    <div className="list-table-heading"><h2>Item budgets</h2><span>{loading ? '— items' : `${data?.count ?? 0} items`}</span></div>
    <div className="item-budget-tabs item-budget-status-tabs" aria-label="Budget status">
      {(['', 'high_usage', 'out_of_budget'] as const).map((value) => <button type="button" key={value} aria-pressed={status === value} onClick={() => setStatus(value)}>{value ? labels[value] : 'All'}</button>)}
    </div>
    <div className="list-table-toolbar item-budget-tools">
      <div className="list-table-search"><div className="item-budget-search"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search budgets" aria-label="Search item budgets" /></div></div>
      <div className="list-table-filters"><label className="item-budget-period-select-label"><span className="sr-only">Spending period</span><select className="item-budget-period-select" aria-label="Spending period" value={months} onChange={(event) => setMonths(Number(event.target.value) as 0 | 3 | 6 | 12)}><option value={0}>Total</option><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></label></div>
    </div>
    <DataTable
      label="Item budgets"
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      loading={loading}
      error={error || null}
      onRetry={() => setRevision((value) => value + 1)}
      empty={{ title: 'No item budgets.' }}
      summary={summary}
      pagination={{ page, pageCount, onPageChange: (next) => setPagination({ key: filterKey, page: next }) }}
      minWidthClass="min-w-[1000px]"
      framed={false}
      className="list-table-data item-budget-data"
    />
  </section>;
}
