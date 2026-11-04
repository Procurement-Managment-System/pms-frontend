import { useMemo, useState } from 'react';
import { LuCalendarDays, LuCircleCheck, LuRefreshCw, LuSettings2, LuTriangleAlert, LuWallet } from 'react-icons/lu';
import type { DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import type { DepartmentHeadAssignment } from '../access/department-head/budgetAccess.ts';
import '../styles/budget-holder/availability.css';

const currency = (amount: number | null) => amount == null
  ? 'Not set'
  : 'UGX ' + new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount);

const previewDepartments: DepartmentHeadAssignment[] = [
  { id: 1, name: 'Administration', code: 'ADMIN', head: { id: 'budget-holder' }, is_active: true },
];

const previewBudget: DepartmentBudgetSnapshot = {
  department: { id: 1, name: 'Administration', code: 'ADMIN' },
  allocation: 2_270_500,
  allocationUnavailableReason: '',
  committed: 1_287_660,
  pending: 0,
  spent: 0,
  available: 982_840,
  utilizationPercent: 57,
  costCentreCount: 4,
  financialYear: { id: 1, name: 'FY 2026', start_date: '2026-01-01', end_date: '2026-12-31', is_closed: false },
  availableYears: [{ id: 1, name: 'FY 2026' }],
  commitments: [
    { id: 1, reference: 'REQ-2026-0142', title: 'IT Operations supplies', requester: 'A. Tendo', costCentre: 'IT-OPS-2026', status: 'Committed', amount: 312_420, date: '2026-10-01' },
    { id: 2, reference: 'REQ-2026-0137', title: 'Facilities maintenance', requester: 'P. Atim', costCentre: 'FAC-MNT-2026', status: 'Committed', amount: 171_250, date: '2026-09-24' },
    { id: 3, reference: 'REQ-2026-0124', title: 'Administrative supplies', requester: 'N. Sarah', costCentre: 'ADM-SUP-2026', status: 'Committed', amount: 468_650, date: '2026-09-18' },
    { id: 4, reference: 'REQ-2026-0119', title: 'Transport operations', requester: 'J. Kato', costCentre: 'TR-OPS-2026', status: 'Committed', amount: 335_340, date: '2026-09-10' },
  ],
  commitmentsUnavailable: false,
  costCenters: [
    { id: 1, code: 'IT-OPS-2026', name: 'IT Operations', allocated: 575_000, lines: [] },
    { id: 2, code: 'FAC-MNT-2026', name: 'Facilities Maintenance', allocated: 582_500, lines: [] },
    { id: 3, code: 'ADM-SUP-2026', name: 'Administrative Supplies', allocated: 583_000, lines: [] },
    { id: 4, code: 'TR-OPS-2026', name: 'Transport Operations', allocated: 530_000, lines: [] },
  ],
  allocations: [
    { id: 1, cost_center_id: 1, cost_center: 'IT Operations', cost_center_code: 'IT-OPS-2026', amount: 575_000 },
    { id: 2, cost_center_id: 2, cost_center: 'Facilities Maintenance', cost_center_code: 'FAC-MNT-2026', amount: 582_500 },
    { id: 3, cost_center_id: 3, cost_center: 'Administrative Supplies', cost_center_code: 'ADM-SUP-2026', amount: 583_000 },
    { id: 4, cost_center_id: 4, cost_center: 'Transport Operations', cost_center_code: 'TR-OPS-2026', amount: 530_000 },
  ],
};

export function BudgetHolderBudgetAvailabilityPage({ onCreateRequest }: { onCreateRequest?: () => void }) {
  const departments = previewDepartments;
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(1);
  const directoryLoading = false;
  const directoryError = '';
  const budget = selectedDepartmentId === 1 ? previewBudget : null;
  const loading = false;
  const error = '';
  const [budgetCodeId, setBudgetCodeId] = useState('');
  const [requestAmount, setRequestAmount] = useState('');
  const [requiredDate, setRequiredDate] = useState('');
  const [availabilityResult, setAvailabilityResult] = useState<{ sufficient: boolean; available: number; after: number } | null>(null);

  const allocated = budget?.allocation ?? null;
  const available = budget?.available ?? (allocated === null ? null : allocated - (budget?.committed ?? 0));
  const utilization = allocated && budget ? Math.min(100, Math.round(budget.committed / allocated * 100)) : null;
  const format = (value: number | null) => currency(value);
  const budgetRows = useMemo(() => {
    if (!budget) return [];
    if (budget.costCenters?.length) return budget.costCenters.map((center) => {
      const committed = budget.commitments.reduce((sum, item) => {
        const cost = item.costCentre.toLocaleLowerCase();
        return cost.includes(center.code.toLocaleLowerCase()) || cost.includes(center.name.toLocaleLowerCase()) ? sum + (item.amount ?? 0) : sum;
      }, 0);
      const balance = center.allocated - committed;
      const percent = center.allocated ? Math.round((committed / center.allocated) * 100) : 0;
      return { id: String(center.id), code: center.code, name: center.name, allocated: center.allocated, committed, available: balance, utilization: Math.max(0, percent) };
    });
    return budget.allocations.map((allocation) => {
      const committed = budget.commitments.reduce((sum, item) => {
        const cost = item.costCentre.toLocaleLowerCase();
        return cost.includes(allocation.cost_center_code.toLocaleLowerCase()) || cost.includes(allocation.cost_center.toLocaleLowerCase()) ? sum + (item.amount ?? 0) : sum;
      }, 0);
      const balance = allocation.amount - committed;
      return { id: String(allocation.id), code: allocation.cost_center_code, name: allocation.cost_center, allocated: allocation.amount, committed, available: balance, utilization: allocation.amount ? Math.max(0, Math.round((committed / allocation.amount) * 100)) : 0 };
    });
  }, [budget]);
  const atRiskCount = budgetRows.filter((row) => row.available < 0 || row.utilization >= 90).length;
  const selectedBudgetRow = budgetRows.find((row) => row.id === budgetCodeId) ?? budgetRows[0];

  function checkAvailability() {
    const amount = Number(requestAmount);
    if (!selectedBudgetRow || !Number.isFinite(amount) || amount <= 0 || !requiredDate) {
      setAvailabilityResult(null);
      return;
    }
    const after = selectedBudgetRow.available - amount;
    setAvailabilityResult({ sufficient: after >= 0, available: selectedBudgetRow.available, after });
  }

  return (
    <section className="workspace-dashboard budget-holder-availability-page mx-auto w-full max-w-[1500px] space-y-4 p-4 text-content sm:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-xs font-semibold text-muted">Budget Holder / Budget availability</p><div className="flex flex-wrap items-center gap-2"><h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Department Budget Balances</h1><span className="rounded-full bg-surface px-2 py-1 text-[9px] font-semibold text-muted">Preview data</span></div><p className="mb-0 mt-2 text-sm text-muted">Monitor allocations, commitments and available funds before raising a request.</p></div>
        <div className="flex items-center gap-2">
          <label className="grid gap-1 text-xs text-muted"><span>Department</span><select className="min-w-48 rounded-md border border-line bg-panel px-2 py-2 text-content" disabled={directoryLoading || Boolean(directoryError)} value={selectedDepartmentId ?? ''} onChange={(event) => {setSelectedDepartmentId(event.target.value ? Number(event.target.value) : null);setAvailabilityResult(null);}}><option value="">Choose department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
          <button type="button" className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-line bg-panel px-3 text-sm text-content disabled:opacity-50" disabled={loading || selectedDepartmentId === null} onClick={() => {setAvailabilityResult(null);setRequestAmount('');setRequiredDate('');}}><LuRefreshCw size={14} /> Reset check</button>
        </div>
      </header>

      {directoryLoading ? <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading departments…</p>
        : directoryError ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{directoryError}</div>
          : !departments.length ? <div role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">No active departments are available.</div>
            : selectedDepartmentId === null ? <div role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Choose a department to view its budget.</div>
              : error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><span>{error}</span><button type="button" className="rounded border border-rose-300 px-3 py-1.5" onClick={() => setAvailabilityResult(null)}>Retry</button></div>
                : loading && !budget ? <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading budget availability…</p>
                  : budget ? <div className="grid gap-3">
                    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {[
                        ['Total Department Budget', format(allocated), 'Annual allocation', <LuWallet key="allocation"/>],
                        ['Available Balance', format(available), `${utilization ?? 0}% utilized`, <LuCircleCheck key="available"/>],
                        ['Committed', format(budget.committed), `${budget.commitments.length} linked requests`, <LuSettings2 key="committed"/>],
                        ['At Risk', `${atRiskCount} codes`, atRiskCount ? 'Low balance or over 90% utilized' : 'No codes currently at risk', <LuTriangleAlert key="risk"/>],
                      ].map(([label, value, note, icon]) => <article key={String(label)} className="budget-holder-kpi rounded-lg border border-line bg-panel p-3"><div className="flex items-start justify-between gap-2"><div><p className="m-0 text-[10px] text-muted">{label}</p><strong className="mt-1 block text-base font-semibold">{value}</strong><small className="mt-1 block text-[9px] text-muted">{note}</small></div><span className="rounded-md bg-surface p-2 text-accent">{icon}</span></div></article>)}
                    </section>

                    <section className="rounded-lg border border-line bg-panel p-3">
                      <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="m-0 text-sm font-semibold">Budget Availability Check</h2><p className="mb-0 mt-1 text-[10px] text-muted">Validate funds against the selected budget code before creating a purchase request.</p></div><span className="rounded-full bg-surface px-2 py-1 text-[9px] font-semibold text-muted">Preview balance</span></div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <label className="grid gap-1 text-[10px] text-muted"><span>Budget code</span><select className="rounded-md border border-line bg-surface px-2 py-2 text-content" value={budgetCodeId || selectedBudgetRow?.id || ''} onChange={(event) => {setBudgetCodeId(event.target.value);setAvailabilityResult(null);}}><option value="">Choose a code</option>{budgetRows.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</select></label>
                        <label className="grid gap-1 text-[10px] text-muted"><span>Estimated request amount</span><input className="rounded-md border border-line bg-surface px-2 py-2 text-content" type="number" min="1" value={requestAmount} onChange={(event) => {setRequestAmount(event.target.value);setAvailabilityResult(null);}} placeholder="UGX 0.00"/></label>
                        <label className="grid gap-1 text-[10px] text-muted"><span>Required by</span><span className="flex items-center gap-2 rounded-md border border-line bg-surface px-2"><LuCalendarDays size={13}/><input className="min-w-0 flex-1 bg-transparent py-2 text-content outline-none" type="date" value={requiredDate} onChange={(event) => setRequiredDate(event.target.value)}/></span></label>
                      </div>
                      {availabilityResult && <div role="status" className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-[10px] ${availabilityResult.sufficient ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'}`}><span>{availabilityResult.sufficient ? `Budget available — ${format(availabilityResult.after)} remains after this request.` : `Insufficient budget — ${format(availabilityResult.available)} available for this code.`}</span>{availabilityResult.sufficient && onCreateRequest && <button type="button" className="rounded-md bg-accent px-3 py-1.5 font-semibold text-white" onClick={onCreateRequest}>Create Purchase Request</button>}</div>}
                      {!availabilityResult && <button type="button" className="mt-2 rounded-md bg-accent px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-50" disabled={!selectedBudgetRow || !requestAmount || !requiredDate} onClick={checkAvailability}>Check availability</button>}
                    </section>

                    <section className="rounded-lg border border-line bg-panel p-3">
                      <div className="mb-2 flex items-center justify-between gap-3"><div><h2 className="m-0 text-sm font-semibold">Department Budget Codes</h2><p className="mb-0 mt-1 text-[9px] text-muted">Balances updated {budget.financialYear?.name ? `for ${budget.financialYear.name}` : 'from current budget records'}.</p></div><span className="text-[9px] text-muted">{budgetRows.length} budget codes</span></div>
                      {budget.commitmentsUnavailable && <p role="status" className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-[10px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Budget totals loaded, but request commitments could not be retrieved.</p>}
                      {budgetRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-[10px]"><thead><tr className="bg-surface text-[8px] uppercase text-muted"><th className="px-2 py-2">Budget Code</th><th className="px-2 py-2">Cost Centre</th><th className="px-2 py-2 text-right">Allocated</th><th className="px-2 py-2 text-right">Committed</th><th className="px-2 py-2 text-right">Available</th><th className="px-2 py-2">Utilization</th><th className="px-2 py-2">Status</th></tr></thead><tbody>{budgetRows.map((row) => <tr key={row.id} className="border-b border-line last:border-0"><td className="px-2 py-2 font-semibold">{row.code}</td><td className="px-2 py-2">{row.name}</td><td className="px-2 py-2 text-right">{format(row.allocated)}</td><td className="px-2 py-2 text-right">{format(row.committed)}</td><td className={`px-2 py-2 text-right font-semibold ${row.available < 0 ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-300'}`}>{format(row.available)}</td><td className="min-w-28 px-2 py-2"><div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface"><span className={`block h-full rounded-full ${row.utilization >= 90 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{width:`${Math.min(100,row.utilization)}%`}}/></div><span className="text-[8px] text-muted">{row.utilization}%</span></div></td><td className="px-2 py-2"><span className={`rounded-full px-2 py-1 text-[8px] font-semibold ${row.available < 0 || row.utilization >= 90 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'}`}>{row.available < 0 || row.utilization >= 90 ? 'Low balance' : 'Healthy'}</span></td></tr>)}</tbody></table></div> : <p className="m-0 py-5 text-center text-xs text-muted">No budget codes are available for this department.</p>}
                    </section>
                  </div> : null}
    </section>
  );
}
