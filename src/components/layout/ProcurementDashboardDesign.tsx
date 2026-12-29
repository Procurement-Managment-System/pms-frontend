import { useDashboardGreeting } from '../../hooks/useDashboardGreeting.ts';
import { useEffect, useMemo, useState } from 'react';
import { LuArrowUpRight, LuCoins, LuShoppingCart, LuCircleCheck, LuClock3, LuWallet } from 'react-icons/lu';
import { DepartmentSpendBars } from './DepartmentSpendBars.tsx';
import { OverviewGauge, OverviewStatusChart } from './OverviewCharts.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';
import { DashboardPanel, PanelLink } from '../dashboard/index.ts';
import { RoleDashboardLayout } from './RoleDashboardLayout.tsx';
import { getReviewerDashboard, type ReviewerDashboardResponse } from '../../api/reviewerDashboardApi.ts';
import { loadFinanceBudgetDashboard, type FinanceBudgetDashboard } from '../../api/budgets/financeDashboard.ts';
import { listConfirmedPayments, type PaymentRecord } from '../../api/finance/payments.ts';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { withCatalogueRequests } from '../../utils/catalogueDashboardRows.ts';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import './procurementDashboardDesign.css';
import { formatDate, formatMoney, roundPercent } from '../../lib/format/index.ts';
import { requisitionStatus } from '../../lib/status/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';
import { CHART_COLOURS } from '../../lib/chart/colours.ts';
import { DataTable } from '../data/index.ts';
import { useRequestResult } from '../../hooks/useRequestResult.ts';

const loadReviewerDashboard = (signal: AbortSignal) => getReviewerDashboard(10, signal);
const emptyPayments: PaymentRecord[] = [];
async function loadFinanceDashboardData(signal: AbortSignal) {
  const [budget, payments, reviews] = await Promise.allSettled([
    loadFinanceBudgetDashboard({}, signal),
    listConfirmedPayments(signal),
    // Catalogue requests waiting on Finance (as in the Finance Approval queue), then older routed ones.
    withCatalogueRequests(requisitionsApi.listForReview(signal), signal)
      .then((rows) => rows.filter((row) => !row.catalogue || row.can_review)),
  ]);
  return {
    budget: budget.status === 'fulfilled' ? budget.value : null,
    payments: payments.status === 'fulfilled' ? payments.value : [],
    reviews: reviews.status === 'fulfilled' ? reviews.value : [],
    errors: [budget.status === 'rejected' ? 'Budget totals' : '', payments.status === 'rejected' ? 'Confirmed payments' : '', reviews.status === 'rejected' ? 'Finance review queue' : ''].filter(Boolean),
  };
}

function amountValue(value: string | number | null | undefined): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

function paymentStatusLabel(value: string): string {
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ProcurementDashboardDesign({ audience, onApprovals, onPurchaseOrders, onRequests, onOpenRequest, onReviewRequest, onPendingApprovalsCount, showHeader = true }: { audience: 'department' | 'finance'; onNewRequest?: () => void; onApprovals?: () => void; onPurchaseOrders?: () => void; onRequests?: () => void; onOpenRequest?: (id: string) => void; /** Opens a request awaiting this approver where the decision is made. */ onReviewRequest?: (id: number) => void; onPendingApprovalsCount?: (count: number) => void; showHeader?: boolean }) {
  const greeting = useDashboardGreeting();
  const [departmentRevision, setDepartmentRevision] = useState(0);
  const [financeRevision, setFinanceRevision] = useState(0);
  const finance = audience === 'finance';
  const departmentResult = useRequestResult(loadReviewerDashboard, 'Reviewer dashboard could not be loaded.', !finance, departmentRevision);
  const departmentData: ReviewerDashboardResponse | null = departmentResult.data ?? null;
  const departmentLoading = departmentResult.loading;
  const departmentError = departmentResult.error;
  const financeResult = useRequestResult(loadFinanceDashboardData, 'Finance dashboard could not be loaded.', finance, financeRevision);
  const financeData = financeResult.data;
  const financeBudget: FinanceBudgetDashboard | null = financeData?.budget ?? null;
  const financePayments: PaymentRecord[] = financeData?.payments ?? emptyPayments;
  const financeReviews: RequisitionRecord[] = financeData?.reviews ?? [];
  const financeLoading = financeResult.loading;
  const financeErrors = financeData?.errors ?? [];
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
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/') || path.startsWith('/api/finance/payments/'))
        setFinanceRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [finance]);
  const requestsByStatus = departmentData?.requests_by_status ?? {};
  const requestsByType = departmentData?.requests_by_type ?? {};
  const pendingReviewCount = departmentData?.pending_approvals_count ?? 0;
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
  const departmentStatusItems = departmentData ? [
    { name: 'Pending reviews', value: pendingReviewCount, colour: CHART_COLOURS.amber },
    ...Object.entries(requestsByStatus)
      .filter(([name, value]) => name !== 'SUBMITTED' && value > 0)
      .map(([name, value]) => ({
        name: name.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
        value,
        colour: name === 'APPROVED' ? CHART_COLOURS.green : name === 'DRAFT' ? CHART_COLOURS.lilac : ['REJECTED', 'CANCELLED'].includes(name) ? CHART_COLOURS.coral : CHART_COLOURS.amber,
      })),
  ] : [];
  const retryDepartmentDashboard = () => setDepartmentRevision((value) => value + 1);
  return <RoleDashboardLayout
    eyebrow={finance ? 'Finance workspace' : 'Reviewer workspace'}
    title={greeting}
    description={finance ? 'A quick look at finance requests, approvals and spend.' : 'A quick look at assigned requests and approvals.'}
    className={`procurement-role-dashboard${finance ? ' finance-overview' : ''}`}
    actions={finance ? <></> : undefined}
    showHeader={showHeader}
      metrics={[
        { label: finance ? 'Requests for Finance' : 'Awaiting your review', value: finance ? financeLoading ? '…' : financeErrors.includes('Finance review queue') ? '—' : financeReviews.length : departmentLoading ? '…' : departmentError ? '—' : departmentData?.total_requests ?? '—', detail: finance ? 'Awaiting Finance review' : 'Assigned requests in your queue', icon: LuShoppingCart, tone: 'green' },
      { label: finance ? 'Confirmed payments' : 'Goods requests', value: finance ? financeLoading ? '…' : financeErrors.includes('Confirmed payments') ? '—' : financePayments.length : departmentLoading ? '…' : departmentError ? '—' : requestsByType.goods ?? 0, detail: finance ? 'Live payment records' : 'Currently awaiting review', icon: finance ? LuCircleCheck : LuShoppingCart, tone: 'violet' },
      { label: finance ? 'Total paid' : 'Services requests', value: finance ? financeLoading ? '…' : financeErrors.includes('Confirmed payments') ? '—' : formatMoney(totalPaid) : departmentLoading ? '…' : departmentError ? '—' : requestsByType.services ?? 0, detail: finance ? 'Sum of confirmed payments' : 'Currently awaiting review', icon: finance ? LuCoins : LuClock3, tone: 'amber' },
      { label: finance ? 'Budget remaining' : 'Goods & services', value: finance ? financeLoading ? '…' : financeErrors.includes('Budget totals') ? '—' : formatMoney(amountValue(financeBudget?.summary.remaining)) : departmentLoading ? '…' : departmentError ? '—' : requestsByType.mixed ?? 0, detail: finance ? 'Current all-years budget balance' : 'Currently awaiting review', icon: finance ? LuWallet : LuCircleCheck, tone: 'blue' },
    ]}
  >
    <div className="proc-dashboard-content">
      {finance && financeErrors.length > 0 && <FinanceAlert tone="error"><div className="flex flex-wrap items-center justify-between gap-2"><span>Could not load live Finance data for: {financeErrors.join(', ')}.</span><button type="button" className="font-semibold underline" onClick={() => setFinanceRevision((value) => value + 1)}>Retry</button></div></FinanceAlert>}
      <div className={`overview-charts grid grid-cols-1 gap-4${finance ? ' xl:grid-cols-3' : ''}`}>
        <DashboardPanel title={finance ? 'Payment status' : 'Review status'} description={finance ? 'Confirmed payments by status' : 'Requests assigned to your review'} className={`min-h-[250px]${finance ? '' : ' xl:col-span-3'}`}>
          {financeLoading && finance ? <p className="p-5 text-center text-xs text-muted" role="status">Loading payment status…</p> : !finance && departmentLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading review status…</p> : !finance && departmentError ? <div className="p-5 text-center text-xs text-muted" role="alert">{departmentError}<button type="button" className="ml-2 font-semibold underline" onClick={retryDepartmentDashboard}>Retry</button></div> : finance && financeErrors.includes('Confirmed payments') ? <p className="p-5 text-center text-xs text-muted">Payment status is unavailable.</p> : <OverviewStatusChart label={finance ? 'Payment settlement status' : 'Reviewer request status'} value={finance ? financePayments.length : departmentLoading || departmentError ? '—' : pendingReviewCount} caption={finance ? 'payments' : 'pending reviews'} items={finance ? settlementItems : departmentStatusItems} />}
        </DashboardPanel>
        {finance && <>
          <DashboardPanel title="Spend by department" description="Recorded spend by department" className="min-h-[250px] finance-spend-panel">
            {financeLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading department spend…</p> : financeErrors.includes('Budget totals') ? <p className="p-5 text-center text-xs text-muted">Department spend is unavailable.</p> : departmentSpend.length ? <DepartmentSpendBars departments={departmentSpend.map(({ id, name, spent }) => ({ id, name, spent: amountValue(spent) }))} /> : <p className="p-5 text-center text-xs text-muted">No department budget data is available.</p>}
          </DashboardPanel>
          <DashboardPanel title="Budget utilization" description="All-years allocation" className="min-h-[250px]">
            {financeLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading budget utilization…</p> : financeErrors.includes('Budget totals') ? <p className="p-5 text-center text-xs text-muted">Budget utilization is unavailable.</p> : <OverviewGauge percent={utilizationPercent} caption="Utilized" left={{ value: formatMoney(financeSpent), label: 'Spent' }} right={{ value: formatMoney(financeAllocated), label: 'Allocated' }} description={financeBudget?.calculation_basis} />}
          </DashboardPanel>
        </>}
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
                  key: 'id',
                  header: 'ID',
                  className: 'proc-request-id-cell whitespace-nowrap',
                  cell: (row) => <span className="proc-request-id-code">{String(row.id).slice(-2)}</span>,
                },
                {
                  key: 'request',
                  header: 'Request',
                  cell: (row) => (
                    <button type="button" onClick={() => openDepartmentRequest(row.id)} className="text-left hover:underline">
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
          <div className="divide-y divide-line">{finance ? financeLoading ? <p className="py-6 text-center text-xs text-muted">Loading Finance reviews…</p> : financeErrors.includes('Finance review queue') ? <p className="py-6 text-center text-xs text-muted">Finance reviews are unavailable.</p> : financeReviews.length ? financeReviews.slice(0, 5).map((request) => <button type="button" key={request.id} onClick={onApprovals} className="flex w-full items-center gap-3 py-3 text-left first:pt-1 hover:bg-surface/70"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">{String(request.id).slice(-2)}</span><span className="min-w-0 flex-1 truncate text-[11px] font-medium text-content">{request.title || `Request REQ-${String(request.id).padStart(4, '0')}`}<small className="mt-1 block text-xs font-normal text-muted">{request.department_name || 'Department not set'} · Submitted {request.submitted_at ? formatDate(request.submitted_at) : 'date unavailable'}</small></span><LuArrowUpRight size={13}/></button>) : <p className="py-6 text-center text-xs text-muted">No requests are currently awaiting Finance review.</p> : departmentLoading ? <p className="py-6 text-center text-xs text-muted">Loading approvals…</p> : departmentError ? <p className="py-6 text-center text-xs text-muted">Approvals unavailable.</p> : departmentData?.pending_approvals.length ? departmentData.pending_approvals.slice(0, 5).map((row) => <button type="button" key={row.id} onClick={() => (onReviewRequest ? onReviewRequest(row.id) : onApprovals?.())} className="flex w-full items-center gap-3 py-3 text-left first:pt-1 hover:bg-surface/70"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">{String(row.id).slice(-2)}</span><span className="min-w-0 flex-1 truncate text-[11px] font-medium text-content">{row.title}<small className="mt-1 block text-xs font-normal text-muted">Submitted {formatDate(row.created_at)}</small></span><LuArrowUpRight size={13}/></button>) : <p className="py-6 text-center text-xs text-muted">No pending approvals.</p>}</div>
        </DashboardPanel>
      </div>
    </div>
  </RoleDashboardLayout>;
}
