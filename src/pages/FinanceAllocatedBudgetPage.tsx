import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useEffect, useMemo, useState } from 'react';
import { LuDownload, LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { loadFinanceBudgetDashboard, type FinanceBudgetDashboard, type FinanceMoney } from '../api/budgets/financeDashboard.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { ItemBudgetsTable } from '../components/budget-holder/ItemBudgetsTable.tsx';
import { BudgetExceptionsQueue } from '../components/finance/BudgetExceptionsQueue.tsx';
import '../styles/finance-allocated-budget.css';
import { formatMoney } from '../lib/format/index.ts';
import { DataTable, ProgressCell } from '../components/data/index.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

type Allocation = { id: string; campus: string; department: string; allocated: number; committed: number; spent: number; remaining: number };
const number = (value: FinanceMoney | undefined) => { const parsed = Number(value); return value == null || !Number.isFinite(parsed) ? 0 : parsed; };

export function FinanceAllocatedBudgetPage() {
  const [data, setData] = useState<FinanceBudgetDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [year, setYear] = useState('');
  const [campus, setCampus] = useState('');
  const [department, setDepartment] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void loadFinanceBudgetDashboard({ financialYear: year, campus, department }, controller.signal)
      .then((snapshot) => { if (!controller.signal.aborted) setData(snapshot); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Allocated budget data could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year, campus, department]);

  const rows = useMemo<Allocation[]>(() => (data?.department_budgets ?? [])
    .map((row) => ({ id: String(row.id), campus: row.campus, department: row.name, allocated: number(row.allocated), committed: number(row.committed), spent: number(row.spent), remaining: number(row.remaining) }))
    .filter((row) => !search.trim() || `${row.campus} ${row.department}`.toLowerCase().includes(search.trim().toLowerCase())), [data, search]);
  const totals = data?.summary;

  function exportCsv() {
    const content = [['Campus', 'Department', 'Allocated (UGX)', 'Committed (UGX)', 'Spent (UGX)', 'Available (UGX)'], ...rows.map((row) => [row.campus, row.department, row.allocated, row.committed, row.spent, row.remaining])]
      .map((line) => line.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'finance-allocated-budget.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Home / Finance / Allocated Budget" title="Allocated Budget" description="View approved budget allocations, commitments, spending and remaining balances across campuses and departments." controls={<button type="button" disabled={!rows.length} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content hover:bg-surface disabled:opacity-50" onClick={exportCsv}><LuDownload size={14}/> Export CSV</button>}>
    {error && <FinanceAlert tone="error" className="mb-3">{error}</FinanceAlert>}
    {data?.calculation_basis.includes('excluded from this school filter') && <FinanceAlert tone="warning" className="mb-3">{data.calculation_basis}</FinanceAlert>}
    <p className="-mt-2 text-[10px] text-muted">{loading ? 'Loading finance allocations…' : `Live finance data · ${data?.financial_years.find((item) => String(item.id) === year)?.name ?? 'All financial years'}`}</p>
    <section className="fab-metrics" aria-label="Allocated budget summary">
      <article className="fab-kpi fab-kpi--allocated"><span>Total Allocated</span><strong>{totals ? formatMoney(number(totals.allocated)) : '—'}</strong></article>
      <article className="fab-kpi fab-kpi--committed"><span>Total Committed</span><strong>{totals ? formatMoney(number(totals.committed)) : '—'}</strong></article>
      <article className="fab-kpi fab-kpi--spent"><span>Total Spent</span><strong>{totals ? formatMoney(number(totals.spent)) : '—'}</strong></article>
      <article className="fab-kpi fab-kpi--available"><span>Available Balance</span><strong>{totals ? formatMoney(number(totals.remaining)) : '—'}</strong></article>
    </section>
    <DataTable
      label="Budget allocation records"
      minWidthClass="min-w-250"
      loading={loading && !rows.length}
      toolbar={<div className="fab-filters">
        <label>Financial Year<SearchableSelect value={year} onChange={(event) => setYear(event.target.value)}><option value="">All years</option>{(data?.financial_years ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SearchableSelect></label>
        <label>Campus<SearchableSelect value={campus} onChange={(event) => { setCampus(event.target.value); setDepartment(''); }}><option value="">All Campuses</option>{(data?.campuses ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SearchableSelect></label>
        <label>Department<SearchableSelect value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All Departments</option>{(data?.departments ?? []).filter((item) => !campus || (item.campus_ids?.some((id) => String(id) === campus) ?? (String(item.campus_id ?? '') === campus))).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SearchableSelect></label>
        <label className="fab-search"><span>Search budget</span><div><LuSearch size={14}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Campus or department…"/></div></label>
      </div>}
      rows={rows.map((row, index) => ({ ...row, number: index + 1, utilisation: row.allocated ? Math.round(((row.committed + row.spent) / row.allocated) * 100) : 0 }))}
      rowKey={(row) => row.id}
      empty={{ title: 'No finance budget data matches these filters.' }}
      summary={`Showing ${rows.length} department aggregates`}
      footerNote={loading ? 'Refreshing…' : 'Live data from Finance budget dashboard'}
      columns={[
        { key: 'number', header: 'No.', className: 'text-muted', cell: (row) => row.number },
        { key: 'campus', header: 'Campus', cell: (row) => row.campus },
        { key: 'department', header: 'Department', className: 'font-semibold', cell: (row) => row.department },
        { key: 'scope', header: 'Budget Scope', className: 'text-muted', cell: () => 'Department aggregate' },
        { key: 'allocated', header: 'Allocated Budget (UGX)', align: 'end', cell: (row) => formatMoney(row.allocated) },
        { key: 'committed', header: 'Committed (UGX)', align: 'end', cell: (row) => formatMoney(row.committed) },
        { key: 'spent', header: 'Spent (UGX)', align: 'end', cell: (row) => formatMoney(row.spent) },
        { key: 'available', header: 'Available (UGX)', align: 'end', className: 'font-semibold', cell: (row) => formatMoney(row.remaining) },
        { key: 'utilisation', header: 'Utilisation', cell: (row) => <ProgressCell percent={row.utilisation} /> },
      ]}
    />
    <ItemBudgetsTable financialYear={year ? Number(year) : undefined} department={department} school={campus} />
    <BudgetExceptionsQueue />
  </DashboardPageLayout>;
}
