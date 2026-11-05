import { useEffect, useMemo, useState } from 'react';
import { LuCalendarDays, LuCircleCheck, LuRefreshCw, LuTriangleAlert, LuWallet } from 'react-icons/lu';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import '../styles/budget-holder/availability.css';

const currency = (amount: number | null | undefined) => amount == null
  ? 'Not available'
  : 'UGX ' + new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount);

export function BudgetHolderBudgetAvailabilityPage({ onCreateRequest }: { onCreateRequest?: () => void }) {
  const { budgets, loading, error, retry } = useBudgetHolderBudgets();
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [requestAmount, setRequestAmount] = useState('');
  const [requiredDate, setRequiredDate] = useState('');
  const [availabilityResult, setAvailabilityResult] = useState<{ sufficient: boolean; available: number; after: number } | null>(null);
  useEffect(() => {
    if (selectedDepartmentId == null && budgets.length) setSelectedDepartmentId(budgets[0].department.id);
  }, [budgets, selectedDepartmentId]);
  const budget = budgets.find((item) => item.department.id === selectedDepartmentId) ?? null;
  const budgetRows = useMemo(() => budget?.costCenters ?? [], [budget]);
  const available = budget?.available ?? null;
  const allocated = budget?.allocation ?? null;
  const utilization = budget?.utilizationPercent ?? null;

  function checkAvailability() {
    const amount = Number(requestAmount);
    if (available == null || !Number.isFinite(amount) || amount <= 0 || !requiredDate) {
      setAvailabilityResult(null);
      return;
    }
    setAvailabilityResult({ sufficient: available >= amount, available, after: available - amount });
  }

  return (
    <section className="workspace-dashboard budget-holder-availability-page mx-auto w-full max-w-[1500px] space-y-4 p-4 text-content sm:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-xs font-semibold text-muted">Budget / Budget availability</p><h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Department Budget Balances</h1><p className="mb-0 mt-2 text-sm text-muted">Review the latest department allocation, commitment and expenditure totals.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="grid gap-1 text-xs text-muted"><span>Department</span><select className="min-w-48 rounded-md border border-line bg-panel px-2 py-2 text-content" disabled={loading || !budgets.length} value={selectedDepartmentId ?? ''} onChange={(event) => {setSelectedDepartmentId(event.target.value ? Number(event.target.value) : null);setAvailabilityResult(null);}}><option value="">Choose department</option>{budgets.map((item) => <option key={item.department.id} value={item.department.id}>{item.department.name}</option>)}</select></label>
          <button type="button" className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-line bg-panel px-3 text-sm text-content disabled:opacity-50" disabled={loading} onClick={retry}><LuRefreshCw size={14} /> Refresh</button>
        </div>
      </header>
      {loading && <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading assigned department budgets…</p>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><span>{error}</span><button type="button" className="rounded border border-rose-300 px-3 py-1.5" onClick={retry}>Retry</button></div>}
      {!loading && !error && !budgets.length && <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">No active department budgets are assigned to your account.</p>}
      {budget && <div className="grid gap-3">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Allocated', currency(allocated), budget.financialYear?.name ?? 'Current financial year', <LuWallet key="allocation"/>],
            ['Available', currency(available), utilization == null ? 'Utilization unavailable' : `${utilization}% utilized`, <LuCircleCheck key="available"/>],
            ['Committed', currency(budget.committed), 'Department-level backend total', <LuCircleCheck key="committed"/>],
            ['Spent', currency(budget.spent), 'Department-level backend total', <LuTriangleAlert key="spent"/>],
          ].map(([label, value, note, icon]) => <article key={String(label)} className="budget-holder-kpi rounded-lg border border-line bg-panel p-3"><div className="flex items-start justify-between gap-2"><div><p className="m-0 text-[10px] text-muted">{label}</p><strong className="mt-1 block text-base font-semibold">{value}</strong><small className="mt-1 block text-[9px] text-muted">{note}</small></div><span className="rounded-md bg-surface p-2 text-accent">{icon}</span></div></article>)}
        </section>
        <section className="rounded-lg border border-line bg-panel p-3">
          <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="m-0 text-sm font-semibold">Department Availability Check</h2><p className="mb-0 mt-1 text-[10px] text-muted">Compare an estimate with the current department available balance. This does not reserve funds.</p></div><span className="rounded-full bg-surface px-2 py-1 text-[9px] font-semibold text-muted">Live budget total</span></div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-[10px] text-muted"><span>Estimated request amount</span><input className="rounded-md border border-line bg-surface px-2 py-2 text-content" type="number" min="1" value={requestAmount} onChange={(event) => {setRequestAmount(event.target.value);setAvailabilityResult(null);}} placeholder="UGX 0.00"/></label>
            <label className="grid gap-1 text-[10px] text-muted"><span>Required by</span><span className="flex items-center gap-2 rounded-md border border-line bg-surface px-2"><LuCalendarDays size={13}/><input className="min-w-0 flex-1 bg-transparent py-2 text-content outline-none" type="date" value={requiredDate} onChange={(event) => setRequiredDate(event.target.value)}/></span></label>
          </div>
          {availabilityResult && <div role="status" className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-[10px] ${availabilityResult.sufficient ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'}`}><span>{availabilityResult.sufficient ? `Current department balance covers this estimate — ${currency(availabilityResult.after)} would remain.` : `The estimate exceeds the current department balance of ${currency(availabilityResult.available)}.`}</span>{availabilityResult.sufficient && onCreateRequest && <button type="button" className="rounded-md bg-accent px-3 py-1.5 font-semibold text-white" onClick={onCreateRequest}>Create Purchase Request</button>}</div>}
          {!availabilityResult && <button type="button" className="mt-2 rounded-md bg-accent px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-50" disabled={available == null || !requestAmount || !requiredDate} onClick={checkAvailability}>Check availability</button>}
        </section>
        <section className="rounded-lg border border-line bg-panel p-3">
          <div className="mb-2 flex items-center justify-between gap-3"><div><h2 className="m-0 text-sm font-semibold">Department Cost Centres</h2><p className="mb-0 mt-1 text-[9px] text-muted">Allocations are available by cost centre; commitment and expenditure values are returned only at department level.</p></div><span className="text-[9px] text-muted">{budgetRows.length} cost centres</span></div>
          {budgetRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-[10px]"><thead><tr className="bg-surface text-[8px] uppercase text-muted"><th className="px-2 py-2">Cost Centre</th><th className="px-2 py-2">Name</th><th className="px-2 py-2 text-right">Allocated</th><th className="px-2 py-2 text-right">Committed</th><th className="px-2 py-2 text-right">Spent</th><th className="px-2 py-2">Available</th></tr></thead><tbody>{budgetRows.map((row) => <tr key={row.id} className="border-b border-line last:border-0"><td className="px-2 py-2 font-semibold">{row.code}</td><td className="px-2 py-2">{row.name}</td><td className="px-2 py-2 text-right">{currency(row.allocated)}</td><td className="px-2 py-2 text-right">—</td><td className="px-2 py-2 text-right">—</td><td className="px-2 py-2">—</td></tr>)}</tbody></table></div> : <p className="m-0 py-5 text-center text-xs text-muted">No cost centre allocations are available for this department.</p>}
        </section>
      </div>}
    </section>
  );
}
