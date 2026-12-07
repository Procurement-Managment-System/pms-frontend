import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuCheck, LuWallet, LuClock3, LuCoins } from 'react-icons/lu';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { BudgetMetricCard } from '../components/budget-holder/BudgetMetricCard.tsx';
import { newestFinancialYearsFirst } from '../components/budget-holder/financialYearOptions.ts';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/budget-holder/availability.css';
import '../styles/budget-holder/available-budget.css';
import { formatMoney } from '../lib/format/index.ts';
import { DataTable, ProgressCell } from '../components/data/index.ts';
import { SearchInput, SearchableSelect } from '../design-system/ui/index.ts';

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
  const activeRequestId = selectedRequest?.id;
  const [review, setReview] = useState<RequisitionRecord | null>(null);
  const [reviewError, setReviewError] = useState('');
  const requestBudget = review?.id === activeRequestId ? review?.department_budget : null;
  const sufficient = requestBudget?.has_budget && requestBudget.available_after_request != null
    ? !requestBudget.exceeds_available && !requestBudget.item_budget_issue
    : null;

  useEffect(() => {
    if (activeRequestId == null) return;
    const controller = new AbortController();
    setReview(null);
    setReviewError('');
    void requisitionsApi.getReview(activeRequestId, controller.signal)
      .then((record) => { if (!controller.signal.aborted) setReview(record); })
      .catch(() => { if (!controller.signal.aborted) setReviewError('Could not check the budget for this request.'); });
    return () => controller.abort();
  }, [activeRequestId]);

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
    const content = data.map((line) => line.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budget-holder-available-budget.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [budget?.committed, budget?.spent, budget?.available, budget?.utilizationPercent, visibleCostCentres, singleCostCentre]);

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
        <label>Department<SearchableSelect value={departmentId ?? ''} onChange={(event) => changeDepartment(event.target.value)}><option value="">{loading ? 'Loading departments…' : departments.length ? 'Choose department' : 'No departments available'}</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SearchableSelect></label>
        <label>Cost centre<SearchableSelect value={costCentreId} onChange={(event) => setCostCentreId(event.target.value)}><option value="">{costCentres.length ? 'All cost centres' : 'No cost centres available'}</option>{costCentres.map((center) => <option key={center.id} value={center.id}>{center.code} · {center.name}</option>)}</SearchableSelect></label>
        <label>Financial year<SearchableSelect value={yearId ?? ''} onChange={(event) => setYearId(event.target.value ? Number(event.target.value) : undefined)}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</SearchableSelect></label>
      </div>
      {(error || requestError) && <div role="alert" className="bhav-alert">{error || requestError}<button type="button" onClick={retry}>Retry</button></div>}
      {loading && <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading department budgets…</p>}
      {!loading && !error && !budgets.length && <p role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">No active department budget data is available for your account. Summary figures are shown as unavailable.</p>}
      <>
        <section className="bhav-summary" aria-label="Department budget balances">
          <BudgetMetricCard label="Budget allocated" value={formatMoney(totalAllocated)} detail={budget?.department.name ?? departments.find((item) => item.id === departmentId)?.name ?? 'Choose department'} icon={LuWallet} tone="blue" />
          <BudgetMetricCard label="Committed budget" value={formatMoney(totalCommitted)} detail="Confirmed purchase orders only" icon={LuClock3} tone="amber" />
          <BudgetMetricCard label="Total spend" value={formatMoney(totalSpent)} detail="Paid so far" icon={LuCoins} tone="green" />
          <BudgetMetricCard label="Available budget" value={formatMoney(totalAvailable)} detail="Allocated minus committed and spent" icon={LuCheck} tone="violet" />
        </section>
        <div className="bhav-content-grid">
          <DataTable
            label="Department availability by cost centre"
            minWidthClass="min-w-200"
            loading={loading}
            toolbar={<div className="max-w-sm"><SearchInput value={search} onValueChange={setSearch} placeholder="Search cost centre or budget line…" aria-label="Search cost centre or budget line" /></div>}
            rows={visibleCostCentres.map((center) => {
              const committedItems = commitmentsByCostCentre.filter((item) => (item.costCentre.trim().toLowerCase() === center.name.trim().toLowerCase() || item.costCentre.trim().toLowerCase() === center.code.trim().toLowerCase()) && !isPendingCommitment(item.status));
              const committed = committedItems.length && committedItems.every((item) => item.amount != null) ? committedItems.reduce((sum, item) => sum + (item.amount ?? 0), 0) : committedItems.length ? null : budget?.committed === 0 ? 0 : null;
              return { center, committed, spent: singleCostCentre ? budget?.spent : null, available: singleCostCentre ? budget?.available : null, utilisation: singleCostCentre ? budget?.utilizationPercent : null };
            })}
            rowKey={(row) => row.center.id}
            empty={{ title: error ? 'Cost-centre allocations are unavailable until the budget service responds.' : departments.length && budget ? 'No cost centre or budget-line allocations match these filters.' : 'Cost-centre allocation data is not available for this department.' }}
            columns={[
              { key: 'cost-centre', header: 'Cost centre', cell: (row) => <><strong className="block text-content">{row.center.code}</strong><small className="text-muted">{row.center.name}</small></> },
              { key: 'budget-line', header: 'Budget line', cell: (row) => row.center.lines.map((line) => `${line.code} · ${line.name}`).join(', ') || '—' },
              { key: 'allocated', header: 'Allocated', align: 'end', cell: (row) => formatMoney(row.center.allocated) },
              { key: 'committed', header: 'Committed', align: 'end', cell: (row) => formatMoney(row.committed) },
              { key: 'spent', header: 'Spent', align: 'end', cell: (row) => formatMoney(row.spent) },
              { key: 'available', header: 'Available', align: 'end', className: 'font-semibold', cell: (row) => formatMoney(row.available) },
              { key: 'utilisation', header: 'Utilisation', cell: (row) => row.utilisation == null ? '—' : <ProgressCell percent={row.utilisation} /> },
            ]}
          />
          <aside className="bhav-check-panel" aria-label="Check a request against the budget">
            <p className="bhav-eyebrow">Check a request</p>
            <h2>Is the budget available?</h2>
            <label>Request from your queue<SearchableSelect value={selectedRequest?.id ?? ''} onChange={(event) => setSelectedRequestId(event.target.value ? Number(event.target.value) : null)}><option value="">{requestsLoading ? 'Loading requests…' : selectedRequests.length ? 'Select a request' : 'No requests available'}</option>{selectedRequests.map((record) => <option key={record.id} value={record.id}>{record.title || 'Purchase request'} · REQ-{String(record.id).padStart(4, '0')}</option>)}</SearchableSelect></label>
            {selectedRequest ? <>
              {selectedRequest.section_name && <p>Request section {selectedRequest.section_name}</p>}
              <dl>
                <div><dt>Requested amount</dt><dd>{formatMoney(requestBudget?.request_total)}</dd></div>
                <div><dt>Applicable balance</dt><dd>{formatMoney(requestBudget?.available)}</dd></div>
              </dl>
              {reviewError && <p role="alert">{reviewError}</p>}
              {!reviewError && !requestBudget && <p role="status">{review ? 'A budget check is unavailable for this request.' : 'Checking the applicable funds…'}</p>}
              {requestBudget?.item_budget_issue && <p role="alert">{requestBudget.item_budget_issue}</p>}
              {sufficient === true && <p role="status" className="bhav-result bhav-result-ok">Budget available · {formatMoney(requestBudget?.available_after_request)} would remain</p>}
              {sufficient === false && <p role="status" className="bhav-result bhav-result-short">Applicable funds are insufficient.<button type="button" className="bhav-exception-button" onClick={onOpenExceptionalBudget}>Open in Exceptional Budget</button></p>}
              {requestBudget && !requestBudget.has_budget && <p role="status">No applicable budget is allocated.</p>}
            </> : <p className="bhav-result bhav-result-muted">{requestsLoading ? 'Loading your submitted requests…' : 'No requests in your Budget Holder queue for this department.'}</p>}
          </aside>
        </div>
        <p className="bhav-data-note">Committed, spent and available balances are supplied at department level. Cost-centre rows show these values only when the department has one cost centre.</p>
      </>
    </DashboardPageLayout>
  );
}
