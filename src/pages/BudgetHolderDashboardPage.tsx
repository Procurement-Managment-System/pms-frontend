import { useEffect, useState } from 'react';
import { LuClock3, LuCoins, LuWallet } from 'react-icons/lu';
import { notificationsApi, type NotificationRecord } from '../api/activity/notifications.ts';
import { getBudgetHolderOverview, type BudgetHolderOverview } from '../api/budgets/budgetHolderOverview.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DataTable } from '../components/data/index.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { DepartmentSpendBars } from '../components/layout/DepartmentSpendBars.tsx';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { WorkflowStatusBadge } from '../components/status/WorkflowStatusBadge.tsx';
import { DashboardPanel, PanelLink } from '../design-system/index.ts';
import { CHART_COLOURS } from '../lib/chart/colours.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requestAmount } from '../utils/approvalQueue.ts';
import '../components/layout/procurementDashboardDesign.css';

type DashboardProps = {
  onOpenApprovals: () => void;
  onOpenBudgets: (tab: 'Allocated Budget' | 'Committed Budget') => void;
  onOpenRequests: () => void;
  onOpenRequest: (id: number) => void;
  onOpenReports: () => void;
  onOpenNotifications: () => void;
};

const statusGroups = [
  { name: 'Pending', statuses: ['SUBMITTED'], colour: CHART_COLOURS.amber },
  { name: 'Approved', statuses: ['APPROVED'], colour: CHART_COLOURS.green },
  { name: 'Returned', statuses: ['RETURNED', 'RETURNED_FOR_REVISION'], colour: CHART_COLOURS.purple },
  { name: 'Rejected', statuses: ['REJECTED'], colour: CHART_COLOURS.coral },
];

export function BudgetHolderDashboardPage({
  onOpenApprovals,
  onOpenBudgets,
  onOpenRequests,
  onOpenRequest,
  onOpenReports,
  onOpenNotifications,
}: DashboardProps) {
  const [budget, setBudget] = useState<BudgetHolderOverview | null>(null);
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [alerts, setAlerts] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const refresh = () => {
    setLoading(true);
    setRevision((value) => value + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.allSettled([
      getBudgetHolderOverview(signal),
      requisitionsApi.listReview('', 100, signal),
      notificationsApi.list(signal),
    ]).then(([overview, requests, notifications]) => {
      if (signal.aborted) return;
      setBudget(overview.status === 'fulfilled' ? overview.value : null);
      setRecords(requests.status === 'fulfilled' ? requests.value : []);
      setAlerts(notifications.status === 'fulfilled'
        ? notifications.value.filter((item) => item.event === 'budget_exhaustion' && !item.is_read)
        : []);
      setErrors([
        ...(overview.status === 'rejected' ? ['Budget totals'] : []),
        ...(requests.status === 'rejected' ? ['Request activity'] : []),
        ...(notifications.status === 'rejected' ? ['Budget alerts'] : []),
      ]);
      setLoading(false);
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/') || path.startsWith('/api/notifications/') ||
          path.startsWith('/api/budget-allocations/') || path.startsWith('/api/cost-centers/')) {
        setLoading(true);
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  const pending = records.filter((record) => record.status === 'SUBMITTED' && record.can_review);
  const recent = [...records].sort((left, right) => right.updated_at.localeCompare(left.updated_at)).slice(0, 5);
  const departments = (budget?.departments ?? []).filter((entry) => entry.has_budget);
  const spent = departments.length ? budget?.spent : null;
  const topDepartments = departments.map(({ department, spent }) => ({ ...department, spent: Number(spent) }))
    .sort((left, right) => right.spent - left.spent).slice(0, 4);
  const allocated = departments.length ? budget?.allocated : null;
  const utilization = spent != null && Number(allocated) > 0 ? Math.max(0, Math.min(100, (Number(spent) / Number(allocated)) * 100)) : null;
  const money = (value: string | null | undefined) => loading ? '…' : formatMoney(departments.length ? value : null);

  return (
    <RoleDashboardLayout
      eyebrow="Budget Holder workspace"
      title="Overview"
      description="Review budgets and purchase requests for your assigned departments."
      className="procurement-role-dashboard"
      metrics={[
        { label: 'Pending approvals', value: loading ? '…' : errors.includes('Request activity') ? '—' : pending.length, detail: 'Awaiting your review', icon: LuClock3, tone: 'amber', onClick: onOpenApprovals },
        { label: 'Budget allocated', value: money(budget?.allocated), icon: LuWallet, tone: 'blue', onClick: () => onOpenBudgets('Allocated Budget') },
        { label: 'Committed budget', value: money(budget?.committed), icon: LuCoins, tone: 'violet', onClick: () => onOpenBudgets('Committed Budget') },
        { label: 'Budget remaining', value: money(budget?.available), icon: LuWallet, tone: 'green', onClick: onOpenReports },
      ]}
    >
      <div className="proc-dashboard-content">
        {errors.length > 0 && <FinanceAlert tone="error"><div className="flex flex-wrap items-center justify-between gap-2"><span>Could not load {errors.join(', ').toLowerCase()}.</span><button type="button" className="font-semibold underline" disabled={loading} onClick={refresh}>Retry</button></div></FinanceAlert>}
        <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
          <DashboardPanel title="Request Status" className="min-h-[250px]">
            {loading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading request status…</p> :
              errors.includes('Request activity') ? <p className="p-5 text-center text-xs text-muted">Request status is unavailable.</p> :
              <OverviewStatusChart label="Request status distribution" value={records.length} items={statusGroups.map(({ name, statuses, colour }) => ({ name, colour, value: records.filter((record) => statuses.includes(record.status)).length }))} />}
          </DashboardPanel>
          <DashboardPanel title="Spend by Department" className="min-h-[250px]">
            {loading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading department spend…</p> :
              errors.includes('Budget totals') ? <p className="p-5 text-center text-xs text-muted">Department spend is unavailable.</p> :
              topDepartments.length ? <DepartmentSpendBars departments={topDepartments} /> :
              <p className="p-5 text-center text-xs text-muted">No department budget data is available.</p>}
          </DashboardPanel>
          <DashboardPanel title="Budget Utilisation" className="min-h-[250px]">
            {loading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading budget utilisation…</p> :
              <OverviewGauge percent={utilization} caption="Utilised" left={{ value: formatMoney(spent), label: 'Spent' }} right={{ value: formatMoney(allocated), label: 'Allocated' }} />}
          </DashboardPanel>
        </div>
        <div className="overview-bottom grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <DashboardPanel title="Recent Requests" action={<PanelLink onClick={onOpenRequests} />}>
            <DataTable label="Recent requests" framed={false} minWidthClass="min-w-125" rows={recent} rowKey={(record) => record.id} loading={loading}
              error={errors.includes('Request activity') ? 'Requests are unavailable.' : null}
              empty={{ title: "No recent requests." }}
              columns={[
                { key: 'request', header: 'Request', cell: (record) => <button type="button" className="text-button" onClick={() => onOpenRequest(record.id)}>{record.title || 'Purchase request'}</button> },
                { key: 'department', header: 'Department', cell: (record) => record.department_name || '—' },
                { key: 'amount', header: 'Amount', cell: (record) => formatMoney(requestAmount(record)) },
                { key: 'status', header: 'Status', cell: (record) => <WorkflowStatusBadge status={record.status_display} /> },
                { key: 'date', header: 'Updated', cell: (record) => formatDate(record.updated_at) },
              ]} />
          </DashboardPanel>
          <DashboardPanel title="Budget Alerts" action={<PanelLink onClick={onOpenNotifications} />}>
            {loading ? <p className="text-xs text-muted" role="status">Loading budget alerts…</p> :
              errors.includes('Budget alerts') ? <p className="text-xs text-muted">Budget alerts are unavailable.</p> :
              alerts.length === 0 ? <p className="text-xs text-muted">No unread budget alerts.</p> :
              <ul className="m-0 list-none divide-y divide-line p-0">
                {alerts.map((alert) => <li key={alert.id} className="py-3"><strong>{alert.title}</strong><p className="my-1 text-sm">{alert.message}</p><small>{formatDate(alert.created_at)}</small></li>)}
              </ul>}
          </DashboardPanel>
        </div>
      </div>
    </RoleDashboardLayout>
  );
}
