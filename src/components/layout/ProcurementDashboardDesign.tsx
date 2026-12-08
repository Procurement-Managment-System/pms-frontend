import { useEffect, useMemo, useState } from 'react';
import { LuArrowUpRight, LuCoins, LuShoppingCart, LuCircleCheck, LuCircleAlert, LuClock3, LuWallet, LuInfo } from 'react-icons/lu';
import { DepartmentSpendBars } from './DepartmentSpendBars.tsx';
import { OverviewGauge, OverviewStatusChart } from './OverviewCharts.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';
import { DashboardPanel, PanelLink } from '../dashboard/index.ts';
import { RoleDashboardLayout } from './RoleDashboardLayout.tsx';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { getDepartmentDashboard, type DepartmentDashboardResponse } from '../../api/department/departmentDashboardApi.ts';
import { loadFinanceBudgetDashboard, type FinanceBudgetDashboard } from '../../api/budgets/financeDashboard.ts';
import { listConfirmedPayments, type PaymentRecord } from '../../api/finance/payments.ts';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import './procurementDashboardDesign.css';
import { formatDate, formatMoney, roundPercent } from '../../lib/format/index.ts';
import { requisitionStatus } from '../../lib/status/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';
import { CHART_COLOURS } from '../../lib/chart/colours.ts';
import { DataTable } from '../data/index.ts';

function amountValue(value: string | number | null | undefined): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

function paymentStatusLabel(value: string): string {
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function DepartmentSpendChart({ departmentId }: { departmentId: number }) {
  const { data, loading, error, reload } = useDepartmentBudget(undefined, false, departmentId);
  if (loading) return <p className="m-0 p-5 text-center text-xs text-muted" role="status">Loading department spend…</p>;
  if (error) return <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 p-4 text-center text-xs text-muted" role="alert"><span>{error.message}</span><button type="button" onClick={reload} className="rounded-md border border-line px-3 py-1.5 font-semibold text-content hover:bg-table">Retry</button></div>;
  if (!data || data.allocation == null || data.spent == null) return <p className="m-0 p-5 text-center text-xs text-muted">Department spend figures are unavailable.</p>;

  const maxAmount = Math.max(data.allocation, data.spent, 1);
  const bars = [
    { name: 'Spent', amount: data.spent },
    { name: 'Allocated', amount: data.allocation },
  ];
  return <div className="proc-bar-chart"><div className="axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0</span></div>{bars.map(({ name, amount }, index) => <div className="proc-bar-wrap" key={name}><div className="proc-bar" style={{ height: `${Math.max((amount / maxAmount) * 100, 1)}%`, backgroundColor: name === 'Spent' ? CHART_COLOURS.coral : CHART_COLOURS.blue }} tabIndex={0} aria-label={`${name}: ${formatMoney(amount)}`} aria-describedby={`department-spend-tooltip-${index}`}><span className="proc-bar-tooltip" id={`department-spend-tooltip-${index}`} role="tooltip"><strong>{name}</strong><small>{formatMoney(amount)}</small></span></div><small>{name}</small></div>)}</div>;
}

function DepartmentBudgetGauge({ departmentId }: { departmentId: number }) {
  const { data, loading, error, reload } = useDepartmentBudget(undefined, false, departmentId);
  if (loading) return <p className="m-0 p-5 text-center text-xs text-muted" role="status">Loading department budget…</p>;
  if (error) return <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 p-4 text-center text-xs text-muted" role="alert"><span>{error.message}</span><button type="button" onClick={reload} className="rounded-md border border-line px-3 py-1.5 font-semibold text-content hover:bg-table">Retry</button></div>;
  if (!data) return <p className="m-0 p-5 text-center text-xs text-muted">Department budget is unavailable.</p>;

  return <div>
    <OverviewGauge
      percent={data.utilizationPercent ?? null}
      caption="Utilized"
      left={{ value: formatMoney(data.spent ?? null), label: 'Spent' }}
      right={{ value: formatMoney(data.allocation), label: 'Allocated' }}
      description={`${data.department.name}${data.financialYear ? ` · ${data.financialYear.name}` : ''}`}
    />
    {data.allocationUnavailableReason && <p className="mb-0 mt-2 text-center text-[10px] text-muted">{data.allocationUnavailableReason}</p>}
    {data.available != null && <p className="mb-0 mt-2 text-center text-[10px] text-muted">Available balance: {formatMoney(data.available)}</p>}
  </div>;
}

export function ProcurementDashboardDesign({ audience, onApprovals, onPurchaseOrders, onRequests, onOpenRequest, onReviewRequest, onPendingApprovalsCount }: { audience: 'department' | 'finance'; onNewRequest?: () => void; onApprovals?: () => void; onPurchaseOrders?: () => void; onRequests?: () => void; onOpenRequest?: (id: string) => void; /** Opens a request awaiting this approver where the decision is made. */ onReviewRequest?: (id: number) => void; onPendingApprovalsCount?: (count: number) => void }) {
  const [departmentData, setDepartmentData] = useState<DepartmentDashboardResponse | null>(null);
  const [departmentLoading, setDepartmentLoading] = useState(audience === 'department');
  const [departmentError, setDepartmentError] = useState('');
  const [departmentRevision, setDepartmentRevision] = useState(0);
  const [financeBudget, setFinanceBudget] = useState<FinanceBudgetDashboard | null>(null);
  const [financePayments, setFinancePayments] = useState<PaymentRecord[]>([]);
  const [financeReviews, setFinanceReviews] = useState<RequisitionRecord[]>([]);
  const [financeLoading, setFinanceLoading] = useState(audience === 'finance');
  const [financeErrors, setFinanceErrors] = useState<string[]>([]);
  const [financeRevision, setFinanceRevision] = useState(0);
  const finance = audience === 'finance';
  useEffect(() => {
    if (finance) return;
    const controller = new AbortController();
    setDepartmentLoading(true);
    setDepartmentError('');
    getDepartmentDashboard(10, controller.signal).then((data) => {
      if (!controller.signal.aborted) setDepartmentData(data);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      setDepartmentData(null);
      setDepartmentError(error instanceof Error ? error.message : 'Department dashboard could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setDepartmentLoading(false); });
    return () => controller.abort();
  }, [departmentRevision, finance]);
  useEffect(() => {
    if (finance) return;
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/')) setDepartmentRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [finance]);
  useEffect(() => {
    if (!finance) return;
    const controller = new AbortController();
    const { signal } = controller;
    setFinanceLoading(true);
    setFinanceErrors([]);
    void Promise.allSettled([
      loadFinanceBudgetDashboard({}, signal),
      listConfirmedPayments(signal),
      requisitionsApi.listForReview(signal),
    ]).then(([budgetResult, paymentResult, reviewResult]) => {
      if (signal.aborted) return;
      const errors: string[] = [];
      if (budgetResult.status === 'fulfilled') setFinanceBudget(budgetResult.value);
      else { setFinanceBudget(null); errors.push('Budget totals'); }
      if (paymentResult.status === 'fulfilled') setFinancePayments(paymentResult.value);
      else { setFinancePayments([]); errors.push('Confirmed payments'); }
      if (reviewResult.status === 'fulfilled') setFinanceReviews(reviewResult.value);
      else { setFinanceReviews([]); errors.push('Finance review queue'); }
      setFinanceErrors(errors);
    }).finally(() => { if (!signal.aborted) setFinanceLoading(false); });
    return () => controller.abort();
  }, [finance, financeRevision]);
  useEffect(() => {
    if (!finance) return;
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/') || path.startsWith('/api/finance/payments/'))
        setFinanceRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [finance]);
  const requestsByStatus = departmentData?.requests_by_status ?? {};
  const rejectedReturnedRequests = (requestsByStatus.REJECTED ?? 0)
    + (requestsByStatus.RETURNED_FOR_REVISION ?? 0)
    + (requestsByStatus.RETURNED ?? 0);
  const recentRequests = departmentData?.requests ?? [];
  const awaitingIds = new Set((departmentData?.pending_approvals ?? []).map((row) => row.id));
  const openDepartmentRequest = (id: number) => (onReviewRequest && awaitingIds.has(id) ? onReviewRequest(id) : onOpenRequest?.(String(id)));
  useEffect(() => {
    onPendingApprovalsCount?.(finance ? financeReviews.length : departmentData?.pending_approvals_count ?? 0);
  }, [departmentData, finance, financeReviews.length, onPendingApprovalsCount]);
  const totalPaid = useMemo(() => financePayments.reduce((sum, payment) => sum + amountValue(payment.amount), 0), [financePayments]);
  const settlementItems = useMemo(() => [
    { name: 'Paid', value: financePayments.filter((payment) => payment.payment_status === 'PAID').length, colour: CHART_COLOURS.green },
    { name: 'Partially paid', value: financePayments.filter((payment) => payment.payment_status === 'PARTIALLY_PAID').length, colour: CHART_COLOURS.amber },
    { name: 'Unpaid', value: financePayments.filter((payment) => payment.payment_status === 'UNPAID').length, colour: CHART_COLOURS.coral },
  ], [financePayments]);
  const departmentSpend = useMemo(() => [...(financeBudget?.department_budgets ?? [])]
    .sort((left, right) => amountValue(right.spent) - amountValue(left.spent))
    .slice(0, 4), [financeBudget]);
  const financeAllocated = amountValue(financeBudget?.summary.allocated);
  const financeSpent = amountValue(financeBudget?.summary.spent);
  const utilizationPercent = financeAllocated > 0 ? roundPercent(Math.min(100, Math.max(0, (financeSpent / financeAllocated) * 100))) : null;
  const departmentStatusItems = Object.entries(requestsByStatus).filter(([, value]) => value > 0).map(([name, value]) => ({
    name: name.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
    value,
    colour: name === 'APPROVED' ? CHART_COLOURS.green : name === 'DRAFT' ? CHART_COLOURS.lilac : ['REJECTED', 'CANCELLED'].includes(name) ? CHART_COLOURS.coral : CHART_COLOURS.amber,
  }));
  const retryDepartmentDashboard = () => setDepartmentRevision((value) => value + 1);
  return <RoleDashboardLayout
    eyebrow={finance ? 'Finance workspace' : 'Department Head workspace'}
    title="Overview"
    description={finance ? 'A quick look at finance requests, approvals and spend.' : 'A quick look at your procurements, approvals and spend.'}
    className={`procurement-role-dashboard${finance ? ' finance-overview' : ''}`}
    actions={finance ? <></> : undefined}
      metrics={[
      { label: finance ? 'Requests for Finance' : 'Purchase Requests', value: finance ? financeLoading ? '…' : financeErrors.includes('Finance review queue') ? '—' : financeReviews.length : departmentLoading ? '…' : departmentData?.total_requests ?? '—', detail: finance ? 'Awaiting Finance review' : departmentData?.department.name ?? (departmentError ? 'Unavailable' : 'Department requests'), icon: LuShoppingCart, tone: 'green' },
      { label: finance ? 'Confirmed payments' : 'Approvals', value: finance ? financeLoading ? '…' : financeErrors.includes('Confirmed payments') ? '—' : financePayments.length : departmentLoading ? '…' : departmentData?.pending_approvals_count ?? '—', detail: finance ? 'Live payment records' : 'Awaiting your review', icon: LuCircleCheck, tone: 'violet' },
      { label: finance ? 'Total paid' : 'Rejected/Returned', value: finance ? financeLoading ? '…' : financeErrors.includes('Confirmed payments') ? '—' : formatMoney(totalPaid) : departmentLoading ? '…' : departmentData ? rejectedReturnedRequests : '—', detail: finance ? 'Sum of confirmed payments' : 'Rejected or returned requests', icon: finance ? LuCoins : LuCircleAlert, tone: 'amber' },
      { label: finance ? 'Budget remaining' : 'Pending Approvals', value: finance ? financeLoading ? '…' : financeErrors.includes('Budget totals') ? '—' : formatMoney(amountValue(financeBudget?.summary.remaining)) : departmentLoading ? '…' : departmentData?.pending_approvals_count ?? '—', detail: finance ? 'Current all-years budget balance' : 'Awaiting your review', icon: finance ? LuWallet : LuClock3, tone: 'blue' },
    ]}
  >
    <div className="proc-dashboard-content">
      {finance && financeErrors.length > 0 && <FinanceAlert tone="error"><div className="flex flex-wrap items-center justify-between gap-2"><span>Could not load live Finance data for: {financeErrors.join(', ')}.</span><button type="button" className="font-semibold underline" onClick={() => setFinanceRevision((value) => value + 1)}>Retry</button></div></FinanceAlert>}
      <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
        <DashboardPanel title={finance ? 'Payment status' : 'Request Status'} description={finance ? 'Confirmed payments by status' : undefined} className="min-h-[250px]">
          {financeLoading && finance ? <p className="p-5 text-center text-xs text-muted" role="status">Loading payment status…</p> : !finance && departmentLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading request status…</p> : !finance && departmentError ? <div className="p-5 text-center text-xs text-muted" role="alert">{departmentError}<button type="button" className="ml-2 font-semibold underline" onClick={retryDepartmentDashboard}>Retry</button></div> : finance && financeErrors.includes('Confirmed payments') ? <p className="p-5 text-center text-xs text-muted">Payment status is unavailable.</p> : <OverviewStatusChart label={finance ? 'Payment settlement status' : 'Request status distribution'} value={finance ? financePayments.length : departmentData?.total_requests ?? 0} caption={finance ? 'payments' : 'requests'} items={finance ? settlementItems : departmentStatusItems} />}
        </DashboardPanel>
        <DashboardPanel title={finance ? 'Spend by department' : 'Department Spend'} description={finance ? 'Recorded spend by department' : undefined} className={`min-h-[250px]${finance ? ' finance-spend-panel' : ''}`}>
          {finance ? financeLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading department spend…</p> : financeErrors.includes('Budget totals') ? <p className="p-5 text-center text-xs text-muted">Department spend is unavailable.</p> : departmentSpend.length ? <DepartmentSpendBars departments={departmentSpend.map(({ id, name, spent }) => ({ id, name, spent: amountValue(spent) }))} /> : <p className="p-5 text-center text-xs text-muted">No department budget data is available.</p> : departmentLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading department spend…</p> : departmentError ? <p className="p-5 text-center text-xs text-muted">Department spend is unavailable.</p> : departmentData ? <DepartmentSpendChart departmentId={departmentData.department.id} /> : <p className="p-5 text-center text-xs text-muted">Department information is unavailable.</p>}
        </DashboardPanel>
        <DashboardPanel title={finance ? 'Budget utilization' : 'Budget Utilization'} description={finance ? 'All-years allocation' : undefined} className="min-h-[250px]">
          {finance
            ? financeLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading budget utilization…</p> : financeErrors.includes('Budget totals') ? <p className="p-5 text-center text-xs text-muted">Budget utilization is unavailable.</p> : <OverviewGauge percent={utilizationPercent} caption="Utilized" left={{ value: formatMoney(financeSpent), label: 'Spent' }} right={{ value: formatMoney(financeAllocated), label: 'Allocated' }} description={financeBudget?.calculation_basis} />
            : departmentLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading department budget…</p> : departmentError ? <p className="p-5 text-center text-xs text-muted">Department budget is unavailable.</p> : departmentData ? <DepartmentBudgetGauge departmentId={departmentData.department.id} /> : <p className="p-5 text-center text-xs text-muted">Department information is unavailable.</p>}
        </DashboardPanel>
      </div>
      <div className="overview-bottom grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <DashboardPanel title={finance ? 'Recent payments' : 'Recent Requests'} className={finance ? 'finance-recent-payments xl:row-span-2' : ''} action={<PanelLink onClick={finance ? onPurchaseOrders : onRequests} />}>
          {finance ? (
            <DataTable
              label="Recent payments"
              framed={false}
              minWidthClass="min-w-125"
              rows={financePayments.slice(0, 5)}
              rowKey={(payment) => payment.id}
              loading={financeLoading}
              error={financeErrors.includes('Confirmed payments') ? 'Payments are unavailable.' : null}
              empty={{ title: 'No confirmed payments yet' }}
              columns={[
                {
                  key: 'payment',
                  header: 'Payment',
                  cell: (payment) => (
                    <>
                      <span className="proc-project-code">{payment.procurement_reference}</span>
                      {payment.supplier_name}
                    </>
                  ),
                },
                { key: 'amount', header: 'Amount', align: 'end', cell: (payment) => formatMoney(amountValue(payment.amount)) },
                { key: 'status', header: 'Status', cell: (payment) => <FinanceStatusBadge status={paymentStatusLabel(payment.payment_status)} /> },
                { key: 'paid', header: 'Paid on', className: 'text-muted', cell: (payment) => formatDate(payment.payment_date) },
              ]}
            />
          ) : (
            <DataTable
              label="Recent requests"
              framed={false}
              minWidthClass="min-w-125"
              rows={recentRequests.slice(0, 5)}
              rowKey={(row) => row.id}
              loading={departmentLoading}
              error={departmentError ? 'Requests unavailable.' : null}
              onRetry={retryDepartmentDashboard}
              empty={{ title: 'No requests yet' }}
              columns={[
                {
                  key: 'request',
                  header: 'Request',
                  cell: (row) => (
                    <button type="button" onClick={() => openDepartmentRequest(row.id)} className="text-left hover:underline">
                      <span className="proc-project-code">{String(row.id).slice(-2)}</span>
                      {row.title}
                    </button>
                  ),
                },
                { key: 'value', header: 'Value', align: 'end', cell: () => '—' },
                { key: 'status', header: 'Status', cell: (row) => <StatusBadge status={requisitionStatus(row.status)} /> },
                { key: 'created', header: 'Created', className: 'text-muted', cell: (row) => formatDate(row.created_at) },
              ]}
            />
          )}
        </DashboardPanel>
        <DashboardPanel title={finance ? 'My tasks' : 'My Tasks'} action={<PanelLink onClick={onApprovals} />}>
          <div className="divide-y divide-line">{finance ? financeLoading ? <p className="py-6 text-center text-xs text-muted">Loading Finance reviews…</p> : financeErrors.includes('Finance review queue') ? <p className="py-6 text-center text-xs text-muted">Finance reviews are unavailable.</p> : financeReviews.length ? financeReviews.slice(0, 5).map((request) => <button type="button" key={request.id} onClick={onApprovals} className="flex w-full items-center gap-3 py-3 text-left first:pt-1 hover:bg-surface/70"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent-ink">{String(request.id).slice(-2)}</span><span className="min-w-0 flex-1 truncate text-[11px] font-medium text-content">{request.title || `Request REQ-${String(request.id).padStart(4, '0')}`}<small className="mt-1 block text-[10px] font-normal text-muted">{request.department_name || 'Department not set'} · Submitted {request.submitted_at ? formatDate(request.submitted_at) : 'date unavailable'}</small></span><LuArrowUpRight size={13}/></button>) : <p className="py-6 text-center text-xs text-muted">No requests are currently awaiting Finance review.</p> : departmentLoading ? <p className="py-6 text-center text-xs text-muted">Loading approvals…</p> : departmentError ? <p className="py-6 text-center text-xs text-muted">Approvals unavailable.</p> : departmentData?.pending_approvals.length ? departmentData.pending_approvals.slice(0, 5).map((row) => <button type="button" key={row.id} onClick={() => (onReviewRequest ? onReviewRequest(row.id) : onApprovals?.())} className="flex w-full items-center gap-3 py-3 text-left first:pt-1 hover:bg-surface/70"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent-ink">{String(row.id).slice(-2)}</span><span className="min-w-0 flex-1 truncate text-[11px] font-medium text-content">{row.title}<small className="mt-1 block text-[10px] font-normal text-muted">Submitted {formatDate(row.created_at)}</small></span><LuArrowUpRight size={13}/></button>) : <p className="py-6 text-center text-xs text-muted">No pending approvals.</p>}</div>
        </DashboardPanel>
        {finance && <aside className="finance-quick-note flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 p-3 dark:border-brand-800 dark:bg-brand-900/30 xl:col-start-2" aria-label="Budget note">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-800 dark:text-brand-200"><LuInfo size={15} aria-hidden="true" /></span>
          <span className="min-w-0"><strong className="block text-xs font-semibold text-content">Quick note</strong><span className="mt-1 block text-xs text-muted">Budget figures update from approved allocations and payment records.</span></span>
        </aside>}
      </div>
    </div>
  </RoleDashboardLayout>;
}
