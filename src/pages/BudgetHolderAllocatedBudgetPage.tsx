import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { LuDownload, LuRefreshCw, LuSearch, LuWallet } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import '../styles/budget-holder/allocated-budget.css';

const money = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;

export function BudgetHolderAllocatedBudgetPage() {
  const [yearId, setYearId] = useState<number>();
  const [costCentre, setCostCentre] = useState('');
  const [search, setSearch] = useState('');
  const { budgets, loading, error, retry } = useBudgetHolderBudgets(yearId);
  const years = [...new Map(budgets.flatMap((budget) => budget.availableYears ?? []).map((year) => [year.id, year])).values()];
  useEffect(() => {
    if (yearId == null) {
      const currentYear = budgets.find((budget) => budget.financialYear)?.financialYear?.id;
      if (currentYear != null) setYearId(currentYear);
    }
  }, [budgets, yearId]);
  const allRows = budgets.flatMap((budget) => (budget.costCenters ?? []).map((center) => ({ ...center, department: budget.department.name })));
  const rows = useMemo(() => allRows.filter((row) =>
    (!costCentre || String(row.id) === costCentre) &&
    `${row.code} ${row.name} ${row.department}`.toLowerCase().includes(search.trim().toLowerCase())), [allRows, costCentre, search]);
  const allocated = rows.reduce((sum, row) => sum + row.allocated, 0);
  const totalAllocated = budgets.reduce((sum, budget) => sum + (budget.allocation ?? 0), 0);
  const share = totalAllocated ? (allocated / totalAllocated) * 100 : 0;

  function exportCsv() {
    const content = [['Cost Centre', 'Department', 'Code', 'Name', 'Allocated (UGX)'], ...rows.map((row) => [row.code, row.department, row.code, row.name, row.allocated])]
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'budget-holder-allocated-budget.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Budget / Allocated Budget" title="Allocated Budget" description="View approved allocations for your assigned departments.">
    <div className="bha-controls"><label>Financial Year<select value={yearId ?? ''} onChange={(event) => setYearId(event.target.value ? Number(event.target.value) : undefined)}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</select></label><button type="button" onClick={retry} disabled={loading}><LuRefreshCw size={14}/> Refresh</button><button type="button" onClick={exportCsv} disabled={!rows.length}><LuDownload size={14}/> Export</button></div>
    {error && <p role="alert" className="bha-empty">{error}</p>}
    <section className="bha-summary" aria-label="Allocation summary">
      <article><span className="bha-icon"><LuWallet size={18}/></span><div><p>Allocated Budget</p><strong>{loading ? 'Loading…' : money(allocated)}</strong><small>Current filtered allocation</small></div></article>
      <article className="bha-share"><div><p>Share of Department Allocation</p><strong>{totalAllocated ? `${share.toFixed(1)}%` : '—'}</strong><small>Filtered cost centres against assigned departments</small></div><div className="bha-ring" style={{ '--share': `${Math.min(100, share)}%` } as CSSProperties}><span>{totalAllocated ? `${share.toFixed(0)}%` : '—'}</span></div></article>
    </section>
    <section className="bha-table-panel" aria-label="Cost centre allocations">
      <div className="bha-filters"><label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost centre…"/></label><label className="sr-only" htmlFor="bha-cost-centre">Cost centre</label><select id="bha-cost-centre" value={costCentre} onChange={(event) => setCostCentre(event.target.value)}><option value="">All Cost Centres</option>{allRows.map((row) => <option key={`${row.department}-${row.id}`} value={row.id}>{row.code} · {row.name}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="bha-table"><thead><tr><th>Cost Center</th><th>Department</th><th>Description</th><th>Allocated</th><th>% of Department Allocation</th></tr></thead><tbody>{rows.map((row) => {
        const percent = totalAllocated ? Math.round(row.allocated / totalAllocated * 100) : 0;
        return <tr key={`${row.department}-${row.id}`}><td className="bha-code">{row.code}</td><td>{row.department}</td><td>{row.name}</td><td>{money(row.allocated)}</td><td><div className="bha-progress"><span><i style={{ width: `${Math.min(100, percent)}%` }}/></span><b>{percent}%</b></div></td></tr>;
      })}{!loading && !rows.length && <tr><td colSpan={5} className="bha-empty">{error || 'No cost centre allocations are available.'}</td></tr>}</tbody></table></div>
      <footer>Showing {rows.length} cost centre{rows.length === 1 ? '' : 's'} <span>{budgets[0]?.financialYear?.name ?? 'Current financial year'}</span></footer>
    </section>
  </DashboardPageLayout>;
}
