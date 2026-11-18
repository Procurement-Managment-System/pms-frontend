import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuCheck, LuSearch, LuWallet, LuClock3, LuCoins } from 'react-icons/lu';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { BudgetMetricCard } from '../components/budget-holder/BudgetMetricCard.tsx';
import { newestFinancialYearsFirst } from '../components/budget-holder/financialYearOptions.ts';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/budget-holder/availability.css';
import '../styles/budget-holder/available-budget.css';

const currency = (amount: number | null | undefined) => amount == null
  ? 'UGX 0'
  : 'UGX ' + new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount);

function requestAmount(record: RequisitionRecord): number | null {
  if (record.items.length && record.items.every((item) => item.unit_price != null)) {
    return record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
  }
  const estimate = Number(record.estimated_total);
  return record.estimated_total != null && Number.isFinite(estimate) ? estimate : null;
}

function isPendingCommitment(status: string) {
  return /pending|submitted|awaiting|in review/i.test(status);
}

export function BudgetHolderBudgetAvailabilityPage({ onOpenExceptionalBudget, onToolbarActionsChange }: {
  onOpenExceptionalBudget?: () => void;
  onToolbarActionsChange?: (actions: BudgetToolbarActions | null) => void;
}) {
  const [yearId, setYearId] = useState<number>();
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [costCentreId, setCostCentreId] = useState('');
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestError, setRequestError] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const { budgets, loading, error, retry } = useBudgetHolderBudgets(yearId);

  const years = newestFinancialYearsFirst([...new Map(budgets.flatMap((budget) => budget.availableYears ?? []).map((year) => [year.id, year])).values()]);
  const departments = useMemo(() => {
    const byId = new Map<number, { id: number; name: string; code: string }>();
    budgets.forEach((item) => byId.set(item.department.id, item.department));
    requests.forEach((record) => {
      if (record.department != null && !byId.has(record.department)) {
        byId.set(record.department, { id: record.department, name: record.department_name || `Department ${record.department}`, code: '' });
      }
    });
    return [...byId.values()].sort((left, right) => left.name.localeCompare(right.name));
  }, [budgets, requests]);
  const budget = budgets.find((item) => item.department.id === departmentId) ?? null;
  const selectedRequests = requests.filter((record) => departmentId == null || record.department === departmentId)
    .sort((left, right) => new Date(right.submitted_at || right.created_at).getTime() - new Date(left.submitted_at || left.created_at).getTime());
  const selectedRequest = selectedRequests.find((record) => record.id === selectedRequestId) ?? selectedRequests[0] ?? null;
  const requestedAmount = selectedRequest ? requestAmount(selectedRequest) : null;
  const available = budget?.available ?? null;
  const canCheck = requestedAmount != null && available != null;
  const sufficient = canCheck ? available >= requestedAmount! : null;

  useEffect(() => {
    if (!departments.some((item) => item.id === departmentId)) {
      setDepartmentId(departments[0]?.id ?? null);
      setCostCentreId('');
    }
  }, [departments, departmentId]);

  useEffect(() => {
    const controller = new AbortController();
    setRequestsLoading(true);
    setRequestError('');
    void requisitionsApi.listForBudgetHolderReview(controller.signal)
      .then((result) => { if (!controller.signal.aborted) setRequests(result); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setRequestError(reason instanceof Error ? reason.message : 'Requests in your approval queue could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setRequestsLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedRequests.length) {
      setSelectedRequestId(null);
      return;
    }
    if (!selectedRequests.some((record) => record.id === selectedRequestId)) setSelectedRequestId(selectedRequests[0].id);
  }, [selectedRequestId, selectedRequests]);

  const costCentres = [...(budget?.costCenters ?? [])]
    .sort((left, right) => left.code.localeCompare(right.code) || left.name.localeCompare(right.name));
  const visibleCostCentres = useMemo(() => costCentres.filter((center) =>
    (!costCentreId || String(center.id) === costCentreId) &&
    `${center.code} ${center.name} ${center.lines.map((line) => `${line.code} ${line.name} ${line.gl_code}`).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase())), [costCentreId, costCentres, search]);
  const commitmentsByCostCentre = budget?.commitments ?? [];
  const singleCostCentre = costCentres.length === 1;

  function changeDepartment(value: string) {
    setDepartmentId(value ? Number(value) : null);
    setCostCentreId('');
    setSelectedRequestId(null);
  }

  const exportCsv = useCallback(() => {
    const data = [
      ['Cost Centre', 'Budget Line', 'Allocated (UGX)', 'Committed (UGX)', 'Spent (UGX)', 'Available (UGX)', 'Utilisation'],
      ...visibleCostCentres.map((center) => {
        const lineNames = center.lines.map((line) => `${line.code} · ${line.name}`).join('; ');
        return [center.code, lineNames, center.allocated, singleCostCentre ? budget?.committed ?? '' : '', singleCostCentre ? budget?.spent ?? '' : '', singleCostCentre ? budget?.available ?? '' : '', singleCostCentre && budget?.utilizationPercent != null ? `${budget.utilizationPercent}%` : ''];
      }),
    ];
    const content = data.map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budget-holder-available-budget.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [budget?.committed, budget?.spent, budget?.available, visibleCostCentres, singleCostCentre]);

  useEffect(() => {
    onToolbarActionsChange?.({
      refresh: retry,
      exportCsv,
      refreshing: loading,
      exportDisabled: false,
    });
    return () => onToolbarActionsChange?.(null);
  }, [exportCsv, loading, onToolbarActionsChange, retry, visibleCostCentres.length]);

  const totalAllocated = budget?.allocation ?? null;
  const totalCommitted = budget?.committed ?? null;
  const totalSpent = budget?.spent ?? null;
  const totalAvailable = budget?.available ?? null;

  return (
    <DashboardPageLayout
      eyebrow="Budget / Budget availability"
      title="Department Budget Balances"
      description="Review the latest allocation, commitment and spending for a department, then check a request against it."
      className="budget-holder-availability-page budget-holder-available-screen"
    >
      <div className="bhav-controls">
        <label>Department<select value={departmentId ?? ''} onChange={(event) => changeDepartment(event.target.value)}><option value="">{loading ? 'Loading departments…' : departments.length ? 'Choose department' : 'No departments available'}</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Cost centre<select value={costCentreId} onChange={(event) => setCostCentreId(event.target.value)}><option value="">{costCentres.length ? 'All cost centres' : 'No cost centres available'}</option>{costCentres.map((center) => <option key={center.id} value={center.id}>{center.code} · {center.name}</option>)}</select></label>
        <label>Financial year<select value={yearId ?? ''} onChange={(event) => setYearId(event.target.value ? Number(event.target.value) : undefined)}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</select></label>
      </div>
      {(error || requestError) && <div role="alert" className="bhav-alert">{error || requestError}<button type="button" onClick={retry}>Retry</button></div>}
      {loading && <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading department budgets…</p>}
      {!loading && !error && !budgets.length && <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">No active department budget data is available for your account. Summary figures are shown as unavailable.</p>}
      <>
        <section className="bhav-summary" aria-label="Department budget balances">
          <BudgetMetricCard label="Budget allocated" value={currency(totalAllocated)} detail={budget?.department.name ?? departments.find((item) => item.id === departmentId)?.name ?? 'Choose department'} icon={LuWallet} tone="blue" />
          <BudgetMetricCard label="Committed budget" value={currency(totalCommitted)} detail="Confirmed purchase orders only" icon={LuClock3} tone="amber" />
          <BudgetMetricCard label="Total spend" value={currency(totalSpent)} detail="Paid so far" icon={LuCoins} tone="green" />
          <BudgetMetricCard label="Available budget" value={currency(totalAvailable)} detail="Allocated minus committed and spent" icon={LuCheck} tone="violet" />
        </section>
        <div className="bhav-content-grid">
          <section className="bha-table-panel" aria-label="Department availability by cost centre">
            <div className="bha-filters">
              <label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost centre or budget line…" aria-label="Search cost centre or budget line"/></label>
            </div>
            <div className="overflow-x-auto"><table className="bha-table bhav-table"><thead><tr><th>Cost centre</th><th>Budget line</th><th>Allocated</th><th>Committed</th><th>Spent</th><th>Available</th><th>Utilisation</th></tr></thead><tbody>
              {visibleCostCentres.map((center) => {
                const centerCommitments = commitmentsByCostCentre.filter((item) => item.costCentre.trim().toLowerCase() === center.name.trim().toLowerCase() || item.costCentre.trim().toLowerCase() === center.code.trim().toLowerCase());
                const committedItems = centerCommitments.filter((item) => !isPendingCommitment(item.status));
                const committedValue = committedItems.length && committedItems.every((item) => item.amount != null) ? committedItems.reduce((sum, item) => sum + (item.amount ?? 0), 0) : committedItems.length ? null : budget?.committed === 0 ? 0 : null;
                const rowSpent = singleCostCentre ? budget?.spent : null;
                const rowAvailable = singleCostCentre ? budget?.available : null;
                const rowUtilization = singleCostCentre ? budget?.utilizationPercent : null;
                const budgetLines = center.lines.map((line) => `${line.code} · ${line.name}`).join(', ');
                return <tr key={center.id}><td><strong className="bha-code">{center.code}</strong><small className="bha-secondary">{center.name}</small></td><td>{budgetLines || '—'}</td><td>{currency(center.allocated)}</td><td>{currency(committedValue)}</td><td>{currency(rowSpent)}</td><td>{currency(rowAvailable)}</td><td>{rowUtilization == null ? '—' : <div className="bhav-util"><span><i style={{ width: `${Math.min(100, rowUtilization)}%` }}/></span><b>{rowUtilization.toFixed(0)}%</b></div>}</td></tr>;
              })}
              {!visibleCostCentres.length && <tr><td colSpan={7} className="bha-empty">{loading ? 'Loading cost-centre allocations…' : error ? 'Cost-centre allocations are unavailable until the budget service responds.' : departments.length && budget ? 'No cost centre or budget-line allocations match these filters.' : 'Cost-centre allocation data is not available for this department.'}</td></tr>}
            </tbody></table></div>
          </section>
          <aside className="bhav-check-panel" aria-label="Check a request against the budget">
            <p className="bhav-eyebrow">Check a request</p>
            <h2>Is the budget available?</h2>
            <label>Request from your queue<select value={selectedRequest?.id ?? ''} onChange={(event) => setSelectedRequestId(event.target.value ? Number(event.target.value) : null)}><option value="">{requestsLoading ? 'Loading requests…' : selectedRequests.length ? 'Select a request' : 'No requests available'}</option>{selectedRequests.map((record) => <option key={record.id} value={record.id}>{record.title || 'Purchase request'} · REQ-{String(record.id).padStart(4, '0')}</option>)}</select></label>
            {selectedRequest ? <>
              <dl><div><dt>Requested amount</dt><dd>{currency(requestedAmount)}</dd></div><div><dt>Available balance</dt><dd>{currency(available)}</dd></div></dl>
              {sufficient == null ? <p className="bhav-result bhav-result-muted">A priced request and live department balance are needed to complete this check.</p> : sufficient ? <p role="status" className="bhav-result bhav-result-ok">Budget available · {currency(available! - requestedAmount!)} would remain</p> : <><p role="status" className="bhav-result bhav-result-short">Insufficient budget · shortfall {currency(requestedAmount! - available!)}</p><button type="button" className="bhav-exception-button" onClick={onOpenExceptionalBudget} disabled={!onOpenExceptionalBudget}>Open in Exceptional Budget</button></>}
            </> : <p className="bhav-result bhav-result-muted">{requestsLoading ? 'Loading your submitted requests…' : 'No requests in your Budget Holder queue for this department.'}</p>}
          </aside>
        </div>
        <p className="bhav-data-note">Committed, spent and available balances are supplied at department level. Cost-centre rows show these values only when the department has one cost centre.</p>
      </>
    </DashboardPageLayout>
  );
}
