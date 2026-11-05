import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { LuDownload, LuRefreshCw, LuSearch, LuWallet } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import '../styles/budget-holder/allocated-budget.css';

const money = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;

export function BudgetHolderCommittedBudgetPage() {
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
  const committed = budgets.reduce((sum, budget) => sum + budget.committed, 0);
  const allocated = budgets.reduce((sum, budget) => sum + (budget.allocation ?? 0), 0);
  const percent = allocated && budgets.length && budgets.every((budget) => budget.utilizationPercent != null)
    ? budgets.reduce((sum, budget) => sum + (budget.utilizationPercent ?? 0) * (budget.allocation ?? 0), 0) / allocated
    : null;

  function exportCsv() {
    const content = [['Cost Centre', 'Department', 'Committed Amount (UGX)', 'Purchase Orders', 'Cost-centre detail'], ...rows.map((row) => [row.code, row.department, '', 'Unavailable', 'Not returned by the budget API'])]
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'budget-holder-committed-budget.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Budget / Committed Budget" title="Committed Budget" description="View department commitments reported by the budget summary API.">
    <div className="bha-controls"><label>Financial Year<select value={yearId ?? ''} onChange={(event) => setYearId(event.target.value ? Number(event.target.value) : undefined)}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</select></label><button type="button" onClick={retry} disabled={loading}><LuRefreshCw size={14}/> Refresh</button><button type="button" onClick={exportCsv} disabled={!rows.length}><LuDownload size={14}/> Export</button></div>
    {error && <p role="alert" className="bha-empty">{error}</p>}
    <section className="bha-summary" aria-label="Committed budget summary">
      <article><span className="bhc-icon"><LuWallet size={18}/></span><div><p>Committed Budget</p><strong>{loading ? 'Loading…' : budgets.length ? money(committed) : '—'}</strong><small>Backend budget status total for assigned departments</small></div></article>
      <article className="bha-share"><div><p>Utilization</p><strong>{percent == null ? '—' : `${percent.toFixed(1)}%`}</strong><small>Backend definition includes committed and spent amounts</small></div><div className="bha-ring bhc-ring" style={{ '--share': `${Math.min(100, percent ?? 0)}%` } as CSSProperties}><span>{percent == null ? '—' : `${percent.toFixed(0)}%`}</span></div></article>
    </section>
    <section className="bha-table-panel" aria-label="Department commitments">
      <div className="bha-filters"><label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost centre…"/></label><label className="sr-only" htmlFor="bhc-cost-centre">Cost centre</label><select id="bhc-cost-centre" value={costCentre} onChange={(event) => setCostCentre(event.target.value)}><option value="">All Cost Centres</option>{allRows.map((row) => <option key={`${row.department}-${row.id}`} value={row.id}>{row.code} · {row.name}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="bha-table bhc-table"><thead><tr><th>Cost Center</th><th>Department</th><th>Allocated</th><th>Committed</th><th>Spent</th><th>Purchase Orders</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.department}-${row.id}`}><td className="bha-code">{row.code}</td><td>{row.department} · {row.name}</td><td>{money(row.allocated)}</td><td>—</td><td>—</td><td>Unavailable</td></tr>)}{!loading && !rows.length && <tr><td colSpan={6} className="bha-empty">{error || 'No cost centre allocations are available.'}</td></tr>}</tbody></table></div>
      <footer>Showing {rows.length} cost centre{rows.length === 1 ? '' : 's'} <span>{budgets[0]?.financialYear?.name ?? 'Current financial year'} · Cost-centre breakdown is not provided by the backend.</span></footer>
    </section>
  </DashboardPageLayout>;
}
