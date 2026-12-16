import { useDashboardGreeting } from '../hooks/useDashboardGreeting.ts';
import { useEffect, useState } from 'react';
import { LuClock3, LuClipboardList, LuRefreshCw, LuWallet } from 'react-icons/lu';
import { budgetSubmissionsApi, type BudgetSubmission } from '../api/budgets/submissions.ts';
import {
  loadFinanceBudgetDashboard,
  type FinanceBudgetDashboard,
} from '../api/budgets/financeDashboard.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { EmergencyApprovalBanner } from '../components/approvals/EmergencyApprovalBanner.tsx';
import { DashboardPanel, PanelLink } from '../components/dashboard/index.ts';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { Button } from '../design-system/index.ts';
import { formatMoney } from '../lib/format/index.ts';

export function ExecutiveDashboardPage({
  isCfo = false,
  onOpenApprovals,
  onOpenAuditTrail,
  onOpenBudget,
  onOpenPurchaseOrders,
}: {
  isCfo?: boolean;
  onOpenApprovals?: () => void;
  onOpenAuditTrail?: () => void;
  onOpenBudget?: () => void;
  onOpenPurchaseOrders?: () => void;
} = {}) {
  const greeting = useDashboardGreeting();
  const [requests, setRequests] = useState<RequisitionRecord[] | null>(null);
  const [budgets, setBudgets] = useState<BudgetSubmission[] | null>(null);
  const [orders, setOrders] = useState<PurchaseOrderRecord[] | null>(null);
  const [budget, setBudget] = useState<FinanceBudgetDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [refreshRevision, setRefreshRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.allSettled([
      requisitionsApi.listReview('', 100, controller.signal),
      budgetSubmissionsApi.list(controller.signal),
      purchaseOrdersApi.list(controller.signal),
      loadFinanceBudgetDashboard({}, controller.signal),
    ]).then(([requestResult, budgetResult, orderResult, dashboardResult]) => {
      if (controller.signal.aborted) return;
      const failed: string[] = [];
      if (requestResult.status === 'fulfilled') {
        setRequests(requestResult.value.filter((request) => request.can_review));
      } else {
        failed.push('requests');
      }
      if (budgetResult.status === 'fulfilled') {
        setBudgets(budgetResult.value.filter((item) => item.can_decide));
      } else {
        failed.push('budgets');
      }
      if (orderResult.status === 'fulfilled') {
        setOrders(orderResult.value);
      } else {
        failed.push('purchase orders');
      }
      if (dashboardResult.status === 'fulfilled') {
        setBudget(dashboardResult.value);
      } else {
        failed.push('budget totals');
      }
      setErrors(failed);
      setLoading(false);
    });
    return () => controller.abort();
  }, [refreshRevision]);

  function refreshOverview() {
    setLoading(true);
    setErrors([]);
    setRequests(null);
    setBudgets(null);
    setOrders(null);
    setBudget(null);
    setRefreshRevision((revision) => revision + 1);
  }

  const available = (value: number | undefined) =>
    loading ? 'Loading…' : value == null ? 'Unavailable' : String(value);
  const emergencyRequests =
    requests?.filter((request) => request.is_emergency && request.can_review) ?? [];
  const metrics = [
    {
      label: 'Budget spent',
      value: loading
        ? 'Loading…'
        : budget
          ? formatMoney(Number(budget.summary.spent || 0))
          : 'Unavailable',
      detail: 'Recorded expenditure',
      icon: LuWallet,
      tone: 'green' as const,
      onClick: onOpenBudget,
    },
    {
      label: 'Purchase orders',
      value: available(orders?.length),
      detail: 'Visible purchase orders',
      icon: LuClipboardList,
      tone: 'amber' as const,
      onClick: onOpenPurchaseOrders,
    },
    {
      label: 'Requests awaiting your decision',
      value: available(requests?.length),
      detail: 'Your approval queue',
      icon: LuClock3,
      tone: 'blue' as const,
      onClick: onOpenApprovals,
    },
    {
      label: 'Budgets awaiting your decision',
      value: available(budgets?.length),
      detail: 'Budgets ready for your review',
      icon: LuWallet,
      tone: 'violet' as const,
      onClick: onOpenApprovals,
    },
  ];

  return (
    <RoleDashboardLayout
      eyebrow="Home / Dashboard"
      title={greeting}
      description="Monitor budgets, approvals and purchase orders."
      actions={
        isCfo ? (
          <Button
            variant="outline"
            iconStart={<LuRefreshCw className={loading ? 'animate-spin' : undefined} />}
            onClick={refreshOverview}
            disabled={loading}
          >
            Refresh
          </Button>
        ) : undefined
      }
      className={`executive-dashboard ${isCfo ? 'cfo-overview-spacing' : ''}`}
      metrics={metrics}
    >
      {errors.length > 0 && (
        <p role="alert">
          Unable to load: {errors.join(', ')}. Use Refresh to try again or contact your
          administrator.
        </p>
      )}
      <EmergencyApprovalBanner requests={emergencyRequests} onReview={() => onOpenApprovals?.()} />
      <div className="overview-bottom executive-dashboard-bottom">
        <DashboardPanel
          title="Requests awaiting your decision"
          action={<PanelLink onClick={onOpenApprovals}>Open approval queue</PanelLink>}
          className="executive-panel"
        >
          {requests === null ? (
            <p>{loading ? 'Loading…' : 'Requests unavailable.'}</p>
          ) : requests.length === 0 ? (
            <p>No requests awaiting your decision.</p>
          ) : (
            <ul className="executive-awaiting-list">
              {requests.slice(0, 5).map((request) => (
                <li key={request.id}>
                  <strong>{request.title}</strong>
                  <small>
                    REQ-{String(request.id).padStart(4, '0')} ·{' '}
                    {request.department_name || 'Department not specified'}
                  </small>
                  <button
                    type="button"
                    className="executive-request-view"
                    onClick={onOpenApprovals}
                  >
                    Open approval queue
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>
        <DashboardPanel
          title="Budgets awaiting your decision"
          action={<PanelLink onClick={onOpenApprovals}>Open approval queue</PanelLink>}
          className="executive-panel"
        >
          {budgets === null ? (
            <p>{loading ? 'Loading…' : 'Budgets unavailable.'}</p>
          ) : budgets.length === 0 ? (
            <p>No budgets awaiting your decision.</p>
          ) : (
            <ul className="executive-awaiting-list">
              {budgets.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <strong>{item.title}</strong>
                  <small>
                    {item.school_name || 'All schools'} · {formatMoney(Number(item.total))}
                  </small>
                  <button
                    type="button"
                    className="executive-request-view"
                    onClick={onOpenApprovals}
                  >
                    Open approval queue
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>
      </div>
      <DashboardPanel
        title="Recent decisions"
        action={<PanelLink onClick={onOpenAuditTrail}>Open audit trail</PanelLink>}
      >
        <p>View recorded decisions in the audit trail.</p>
      </DashboardPanel>
    </RoleDashboardLayout>
  );
}
