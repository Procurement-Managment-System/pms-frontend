import { useDashboardGreeting } from '../hooks/useDashboardGreeting.ts';
import { useCallback, useEffect, useState } from 'react';
import { LuChevronRight, LuCircleCheck, LuClock3, LuCoins, LuTriangleAlert, LuWallet } from 'react-icons/lu';
import { notificationsApi, type NotificationRecord } from '../api/activity/notifications.ts';
import { getBudgetHolderOverview, type BudgetHolderOverview } from '../api/budgets/budgetHolderOverview.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { CATALOGUE_QUEUE_PATH, type CatalogueQueueEntry } from '../api/requisitions/catalogueWorkflow.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { requisitionStatus } from '../lib/status/status.ts';
import { catalogueWorkItems } from '../utils/catalogueDecisions.ts';
import { DataTable } from '../components/data/index.ts';
import { DepartmentSpendBars } from '../components/layout/DepartmentSpendBars.tsx';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { WorkflowStatusBadge } from '../components/status/WorkflowStatusBadge.tsx';
import { RowActionsMenu } from '../components/dashboard/RowActionsMenu.tsx';
import { Avatar, DashboardPanel, PanelLink } from '../design-system/index.ts';
import { CHART_COLOURS } from '../lib/chart/colours.ts';
import { formatDate, formatMoney, formatMoneyCompact } from '../lib/format/index.ts';
import { isAwaitingHolder, isBudgetAlert, requestStatusCounts, usedPercent } from '../lib/budgetHolder/overview.ts';
import { requestAmount } from '../utils/approvalQueue.ts';
import '../components/layout/procurementDashboardDesign.css';
import '../styles/budget-holder/overview.css';

export type BudgetHolderBudgetTab = 'Allocated Budget' | 'Committed Budget' | 'Available Budget';

type DashboardProps = {
  onOpenBudgets: (tab: BudgetHolderBudgetTab) => void;
  /** Opens the Budget Holder's active approval queue. */
  onOpenApprovalQueue: () => void;
  /** Opens the request in the review dialog, where the decisions are. */
  onOpenRequest: (id: number) => void;
  /** Opens the read-only request details; the title opens the review instead while the request awaits this holder. */
  onViewRequest: (id: number) => void;
  onOpenNotifications: () => void;
};

type Source<T> = { data: T | null; loading: boolean; error: boolean; retry: () => void };

/** One data source with its own loading, error and retry, so one failure affects only its cards. */
function useSource<T>(load: (signal: AbortSignal) => Promise<T>, reloadOn: (path: string) => boolean): Source<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => { setLoading(true); setRevision((value) => value + 1); }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setData(value);
      setError(false);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setData(null);
      setError(true);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [load, revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      if (reloadOn((event as CustomEvent<{ path?: string }>).detail?.path ?? '')) retry();
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [reloadOn, retry]);

  return { data, loading, error, retry };
}

const loadOverview = (signal: AbortSignal) => getBudgetHolderOverview(signal);
/** A dashboard row: a catalogue request (the approver's real work) or an older routed request. */
type DashboardRequest = RequisitionRecord & { catalogue?: boolean };

/** A catalogue queue entry in the row shape the dashboard draws; can_review means it waits for you. */
export function catalogueDashboardRow(entry: CatalogueQueueEntry): DashboardRequest {
  const date = entry.submitted_at ?? '';
  return {
    id: entry.id, title: entry.title, status: entry.status, status_display: requisitionStatus(entry.status).label,
    can_review: entry.status === 'SUBMITTED' && catalogueWorkItems(entry).length > 0,
    requester_name: entry.requester_name ?? '', department_name: entry.destination ?? '', items: [],
    estimated_total: entry.total ?? null, created_at: date, updated_at: date, submitted_at: date, catalogue: true,
  } as unknown as DashboardRequest;
}

/**
 * Every request now goes through the catalogue workflow, so the approver's requests come from
 * its queue (the same one as the Approval queue). Older routed requests are added when available.
 */
const loadRequests = async (signal: AbortSignal): Promise<DashboardRequest[]> => {
  const [catalogue, legacy] = await Promise.all([
    listRecords<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH, signal),
    requisitionsApi.listReview('', 100, signal).catch((): RequisitionRecord[] => []),
  ]);
  const rows = catalogue.map(catalogueDashboardRow);
  const ids = new Set(rows.map((row) => row.id));
  return [...rows, ...legacy.filter((record) => !ids.has(record.id))];
};
const loadAlerts = async (signal: AbortSignal) =>
  (await notificationsApi.list(signal)).filter((item) => isBudgetAlert(item) && !item.is_read);
const budgetChanged = (path: string) => ['/api/requisitions/', '/api/budget-allocations/', '/api/cost-centers/'].some((prefix) => path.startsWith(prefix));
const requestsChanged = (path: string) => path.startsWith('/api/requisitions/');
const alertsChanged = (path: string) => path.startsWith('/api/notifications/');

/** This Budget Holder's real to-dos: requests waiting for them, then unread budget alerts. */
function MyTasks({ requests, pending, alerts, onReview }: {
  requests: Source<DashboardRequest[]>;
  pending: number;
  alerts: Source<NotificationRecord[]>;
  onReview: () => void;
}) {
  if (requests.loading || alerts.loading) return <p className="text-xs text-muted" role="status">Loading your tasks…</p>;
  const unread = alerts.data ?? [];
  if (!requests.error && !alerts.error && pending === 0 && unread.length === 0) {
    return (
      <div className="bh-tasks-empty grid place-items-center gap-2 p-5 text-center">
        <LuCircleCheck size={28} className="text-success-text" aria-hidden="true" />
        <strong className="text-sm">You're all caught up</strong>
        <p className="m-0 text-xs text-muted">No requests are waiting for your review and you have no unread budget alerts.</p>
      </div>
    );
  }
  return (
    <ul className="bh-tasks m-0 list-none divide-y divide-line p-0" aria-label="My tasks">
      {requests.error ? <li className="py-3"><Unavailable what="Your pending requests" onRetry={requests.retry} /></li> : pending > 0 && (
        <li className="py-3">
          <button type="button" className="bh-task flex w-full items-center gap-3 text-left" onClick={onReview}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg role-dashboard-icon role-dashboard-icon--amber"><LuClock3 size={18} aria-hidden="true" /></span>
            <span className="grid min-w-0 flex-1">
              <strong className="text-sm">Review {pending} pending request{pending === 1 ? '' : 's'}</strong>
              <small className="text-muted">Waiting for your budget decision</small>
            </span>
            <LuChevronRight size={16} className="text-muted" aria-hidden="true" />
          </button>
        </li>
      )}
      {alerts.error ? <li className="py-3"><Unavailable what="Budget alerts" onRetry={alerts.retry} /></li> : unread.map((alert) => (
        <li key={alert.id} className="flex gap-3 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg role-dashboard-icon role-dashboard-icon--violet"><LuTriangleAlert size={18} aria-hidden="true" /></span>
          <span className="grid min-w-0 flex-1">
            <strong className="text-sm">{alert.title}</strong>
            <span className="text-xs text-muted">{alert.message}</span>
            <small className="text-muted">{formatDate(alert.created_at)}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Unavailable({ what, onRetry }: { what: string; onRetry: () => void }) {
  return <div className="p-5 text-center text-xs text-muted" role="alert">{what} could not be loaded. <button type="button" className="font-semibold text-accent underline" onClick={onRetry}>Retry</button></div>;
}

export function BudgetHolderDashboardPage({ onOpenBudgets, onOpenApprovalQueue, onOpenRequest, onViewRequest, onOpenNotifications }: DashboardProps) {
  const greeting = useDashboardGreeting();
  const overview = useSource<BudgetHolderOverview>(loadOverview, budgetChanged);
  const requests = useSource<DashboardRequest[]>(loadRequests, requestsChanged);
  const alerts = useSource<NotificationRecord[]>(loadAlerts, alertsChanged);

  const records = requests.data ?? [];
  const pending = records.filter(isAwaitingHolder);
  const recent = [...records].sort((left, right) => (right.updated_at ?? '').localeCompare(left.updated_at ?? '')).slice(0, 5);
  // Catalogue requests open in the Approval queue's drawer, which shows them read-only when nothing waits for you.
  const view = (record: DashboardRequest) => (record.catalogue ? onOpenRequest(record.id) : onViewRequest(record.id));
  const budget = overview.data;
  const departments = (budget?.departments ?? []).filter((entry) => entry.has_budget);
  const hasBudget = departments.length > 0;
  // Largest use first; committed and spent are the same department rows that add up to the summary cards.
  const departmentSpend = departments.map(({ department, spent, committed }) => ({ ...department, spent: Number(spent), committed: Number(committed) }))
    .sort((left, right) => (right.committed + right.spent) - (left.committed + left.spent));
  const topDepartments = departmentSpend.slice(0, 4);
  // Used budget is committed plus spent, measured in exact cents against what is allocated.
  const usage = budget && hasBudget ? {
    used: usedPercent(budget.spent, budget.committed, budget.allocated),
    spent: usedPercent(budget.spent, '0', budget.allocated),
    committed: usedPercent('0', budget.committed, budget.allocated),
  } : null;
  const figure = (value: string | undefined, label: string) => ({
    value: hasBudget ? formatMoneyCompact(value) : '—', label, description: hasBudget ? `${label}: ${formatMoney(value)}` : undefined,
  });
  const money = (value: string | null | undefined) => overview.loading ? '…' : formatMoney(hasBudget ? value : null);

  return (
    <RoleDashboardLayout
      eyebrow="Budget Holder workspace"
      title={greeting}
      description="Review budgets and purchase requests for your assigned departments."
      className="procurement-role-dashboard budget-holder-overview"
      metrics={[
        { label: 'Pending approvals', value: requests.loading ? '…' : requests.error ? '—' : pending.length, detail: 'Awaiting your review', icon: LuClock3, tone: 'amber', onClick: onOpenApprovalQueue },
        { label: 'Budget allocated', value: money(budget?.allocated), detail: 'This financial year', icon: LuWallet, tone: 'blue', onClick: () => onOpenBudgets('Allocated Budget') },
        { label: 'Committed budget', value: money(budget?.committed), detail: 'Approved, not yet spent', icon: LuCoins, tone: 'violet', onClick: () => onOpenBudgets('Committed Budget') },
        { label: 'Budget remaining', value: money(budget?.available), detail: 'Available to commit', icon: LuWallet, tone: 'green', onClick: () => onOpenBudgets('Available Budget') },
      ]}
    >
      <div className="proc-dashboard-content">
        <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
          <DashboardPanel title="Request Status" className="min-h-[250px]">
            {requests.loading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading request status…</p> :
              requests.error ? <Unavailable what="Request status" onRetry={requests.retry} /> :
              <OverviewStatusChart label="Request status distribution" value={records.length} caption="requests" emptyText="No requests yet"
                items={requestStatusCounts(records).map(({ key, label, colour, value }) => ({ id: key, name: label, colour, value }))}
                onSelect={onOpenApprovalQueue} />}
          </DashboardPanel>
          <DashboardPanel title="Spend by Department" className="min-h-[250px]">
            {overview.loading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading department spend…</p> :
              overview.error ? <Unavailable what="Department spend" onRetry={overview.retry} /> :
              !topDepartments.length ? <p className="p-5 text-center text-xs text-muted">No department budget is assigned to you yet.</p> : <>
                <DepartmentSpendBars variant="budget-holder" departments={topDepartments} emptyText="No spending recorded yet" />
                {departmentSpend.length > topDepartments.length && <p className="m-0 mt-2 text-[11px] text-muted">Showing the {topDepartments.length} departments with the most use, of {departmentSpend.length}.</p>}
              </>}
          </DashboardPanel>
          <DashboardPanel title="Budget Utilisation" className="min-h-[250px]">
            {overview.loading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading budget utilisation…</p> :
              overview.error ? <Unavailable what="Budget utilisation" onRetry={overview.retry} /> :
              !hasBudget ? <p className="p-5 text-center text-xs text-muted">No department budget is assigned to you yet.</p> :
              <OverviewGauge percent={usage?.used ?? null} caption="Used" left={figure(budget?.spent, 'Spent')} right={figure(budget?.allocated, 'Allocated')}
                description="Used budget is committed plus spent, against the allocated budget."
                segments={[
                  { label: 'Spent', percent: usage?.spent ?? 0, colour: CHART_COLOURS.purple },
                  { label: 'Committed, not yet spent', percent: usage?.committed ?? 0, colour: CHART_COLOURS.lilac },
                ]}
                figures={[figure(budget?.spent, 'Spent'), figure(budget?.committed, 'Committed'), figure(budget?.allocated, 'Allocated')]} />}
          </DashboardPanel>
        </div>
        <div className="overview-bottom grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <DashboardPanel title="Recent Requests" action={<PanelLink onClick={onOpenApprovalQueue} />}>
            {requests.error ? <Unavailable what="Recent requests" onRetry={requests.retry} /> :
              <DataTable label="Recent requests" framed={false} minWidthClass="min-w-0" rows={recent} rowKey={(record) => record.id} loading={requests.loading}
                empty={{ title: 'No recent requests.' }}
                columns={[
                  { key: 'request', header: 'Request', className: 'w-full', cell: (record) => (
                    <span className="flex min-w-32 items-center gap-3">
                      <Avatar name={record.requester_name || 'Requester'} size="sm" />
                      <span className="grid min-w-0">
                        <button type="button" className="text-button truncate text-left" onClick={() => (isAwaitingHolder(record) ? onOpenRequest(record.id) : view(record))}>{record.title || 'Purchase request'}</button>
                        <small className="truncate text-muted">{[record.requester_name, record.department_name].filter(Boolean).join(' · ') || '—'}</small>
                        {/* Phones: status and date sit under the title instead of in their own column. */}
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 md:hidden">
                          <WorkflowStatusBadge status={record.status_display} />
                          <small className="text-muted">{formatMoney(requestAmount(record))} · {formatDate(record.updated_at)}</small>
                        </span>
                      </span>
                    </span>
                  ) },
                  { key: 'amount', header: 'Amount', align: 'end', className: 'whitespace-nowrap', hideBelow: 'md', cell: (record) => formatMoney(requestAmount(record)) },
                  { key: 'status', header: 'Status', hideBelow: 'md', cell: (record) => (
                    <span className="grid justify-items-start gap-1">
                      <WorkflowStatusBadge status={record.status_display} />
                      <small className="whitespace-nowrap text-muted">Updated {formatDate(record.updated_at)}</small>
                    </span>
                  ) },
                  { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'w-px !px-1', cell: (record) => (
                    <RowActionsMenu label={`Actions for ${record.title || 'purchase request'}`} actions={[
                      { label: 'View', onSelect: () => view(record) },
                      ...(isAwaitingHolder(record) ? [{ label: 'Review', onSelect: () => onOpenRequest(record.id) }] : []),
                    ]} />
                  ) },
                ]} />}
          </DashboardPanel>
          <DashboardPanel title="My Tasks" action={<PanelLink onClick={onOpenNotifications} />}>
            <MyTasks requests={requests} pending={pending.length} alerts={alerts} onReview={onOpenApprovalQueue} />
          </DashboardPanel>
        </div>
      </div>
    </RoleDashboardLayout>
  );
}
