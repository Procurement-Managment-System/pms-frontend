import { useEffect, useState } from 'react';
import { LuRefreshCw, LuWallet } from 'react-icons/lu';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { ApiError } from '../api/client.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import type { DepartmentHeadAssignment } from '../access/department-head/budgetAccess.ts';

const currency = (amount: number | null) => amount == null
  ? 'Not set'
  : 'UGX ' + new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount);

export function BudgetHolderBudgetAvailabilityPage() {
  const [departments, setDepartments] = useState<DepartmentHeadAssignment[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState('');
  const [budget, setBudget] = useState<DepartmentBudgetSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void listRecords<DepartmentHeadAssignment>('/api/departments/', controller.signal, true)
      .then((items) => {
        if (controller.signal.aborted) return;
        const active = items.filter((item) => item.is_active !== false);
        setDepartments(active);
        const assigned = active.filter((item) => item.head !== null);
        if (assigned.length === 1) setSelectedDepartmentId(assigned[0]!.id);
        else if (active.length === 1) setSelectedDepartmentId(active[0]!.id);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setDirectoryError(reason instanceof Error ? reason.message : 'Departments could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setDirectoryLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (selectedDepartmentId === null) {
      setBudget(null);
      setLoading(false);
      setError('');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void budgetsApi.getDepartmentBudget(controller.signal, undefined, false, selectedDepartmentId)
      .then((result) => { if (!controller.signal.aborted) setBudget(result); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          const apiError = reason instanceof ApiError ? reason : null;
          setBudget(null);
          setError(reason instanceof Error ? reason.message : 'Budget availability could not be loaded.');
          if (apiError?.status === 401) setError('Budget data requires an active account session.');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selectedDepartmentId, reload]);

  const allocated = budget?.allocation ?? null;
  const available = allocated === null ? null : allocated - (budget?.committed ?? 0);
  const utilization = allocated && budget ? Math.min(100, Math.round(budget.committed / allocated * 100)) : null;
  const format = (value: number | null) => currency(value);

  return (
    <section className="workspace-dashboard mx-auto w-full max-w-[1500px] space-y-4 p-4 text-content sm:p-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-xs font-semibold text-muted">Budget Holder / Budget availability</p><h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Budget availability</h1><p className="mb-0 mt-2 text-sm text-muted">Review allocations, commitments and available balances.</p></div>
        <div className="flex items-center gap-2">
          <label className="grid gap-1 text-xs text-muted"><span>Department</span><select className="min-w-48 rounded-md border border-line bg-panel px-2 py-2 text-content" disabled={directoryLoading || Boolean(directoryError)} value={selectedDepartmentId ?? ''} onChange={(event) => setSelectedDepartmentId(event.target.value ? Number(event.target.value) : null)}><option value="">Choose department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
          <button type="button" className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-line bg-panel px-3 text-sm text-content disabled:opacity-50" disabled={loading || selectedDepartmentId === null} onClick={() => setReload((value) => value + 1)}><LuRefreshCw size={14} /> Refresh</button>
        </div>
      </header>

      {directoryLoading ? <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading departments…</p>
        : directoryError ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{directoryError}</div>
          : !departments.length ? <div role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">No active departments are available.</div>
            : selectedDepartmentId === null ? <div role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Choose a department to view its budget.</div>
              : error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><span>{error}</span><button type="button" className="rounded border border-rose-300 px-3 py-1.5" onClick={() => setReload((value) => value + 1)}>Retry</button></div>
                : loading && !budget ? <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading budget availability…</p>
                  : budget ? <div className="grid gap-4">
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {[
                        ['Total allocation', format(allocated)],
                        ['Committed', format(budget.committed)],
                        ['Available', format(available)],
                        ['Utilization', utilization === null ? '—' : utilization + '%'],
                      ].map(([label, value]) => <article id={`budget-holder-${label === 'Total allocation' ? 'total-allocation' : label.toLowerCase()}`} key={label} className="scroll-mt-6 rounded-lg border border-line bg-panel p-4"><p className="m-0 text-xs text-muted">{label}</p><strong className="mt-2 block text-xl font-semibold text-content">{value}</strong>{label === 'Total allocation' && budget.allocationUnavailableReason && <small className="mt-2 block text-xs text-muted">{budget.allocationUnavailableReason}</small>}</article>)}
                    </div>
                    <section id="budget-holder-cost-centres" className="scroll-mt-6 rounded-lg border border-line bg-panel p-4"><div className="mb-3 flex items-center gap-2"><LuWallet size={16} /><h2 className="m-0 text-base font-semibold">Cost-centre allocations</h2></div>{budget.allocations.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="px-2 py-2">Cost centre</th><th className="px-2 py-2">Code</th><th className="px-2 py-2 text-right">Allocation</th></tr></thead><tbody>{budget.allocations.map((item) => <tr key={item.id} className="border-b border-line last:border-0"><td className="px-2 py-2">{item.cost_center}</td><td className="px-2 py-2 text-muted">{item.cost_center_code}</td><td className="px-2 py-2 text-right">{format(item.amount)}</td></tr>)}</tbody></table></div> : <p className="m-0 text-sm text-muted">No cost-centre allocations are set for this department.</p>}</section>
                    <section className="rounded-lg border border-line bg-panel p-4"><h2 className="mb-3 mt-0 text-base font-semibold">Commitments</h2>{budget.commitmentsUnavailable ? <p role="status" className="m-0 text-sm text-muted">Budget totals loaded, but request commitments could not be retrieved.</p> : budget.commitments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="px-2 py-2">Request</th><th className="px-2 py-2">Requester</th><th className="px-2 py-2">Cost centre</th><th className="px-2 py-2">Status</th><th className="px-2 py-2 text-right">Amount</th></tr></thead><tbody>{budget.commitments.map((item) => <tr key={item.id} className="border-b border-line last:border-0"><td className="px-2 py-2"><strong>{item.reference}</strong><small className="block text-xs text-muted">{item.title}</small></td><td className="px-2 py-2">{item.requester}</td><td className="px-2 py-2">{item.costCentre}</td><td className="px-2 py-2">{item.status}</td><td className="px-2 py-2 text-right">{format(item.amount)}</td></tr>)}</tbody></table></div> : <p className="m-0 text-sm text-muted">No commitments.</p>}</section>
                  </div> : null}
    </section>
  );
}
