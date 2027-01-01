import { useDashboardGreeting } from '../hooks/useDashboardGreeting.ts';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {

  LuBuilding2,
  LuChevronRight,
  LuChartNoAxesColumn,
  LuClipboardList,
  LuShoppingCart,
} from 'react-icons/lu';
import {
  requisitionsApi,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi, isDirectResponse, responsesReady, type BidEvaluationRecord, type ProcurementSolicitationRecord } from '../api/procurement/evaluations.ts';
import { notificationsApi, type NotificationRecord } from '../api/activity/notifications.ts';
import { externalApprovalsApi, type ExternalApprovalLinkRecord } from '../api/procurement/externalApprovals.ts';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { DashboardPanel, PanelLink } from '../components/dashboard/index.ts';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { needsPurchaseOrder } from '../utils/purchaseOrderLines.ts';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';
import { formatDate, formatMoney, kampalaDate } from '../lib/format/index.ts';
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { CHART_COLOURS, seriesColour } from '../lib/chart/colours.ts';
import { Select } from '../design-system/ui/index.ts';
import { DataTable } from '../components/data/index.ts';
import { requisitionAmount } from '../lib/requisitions/index.ts';
import { nextProcurementStep, type ProcurementNextStep } from '../lib/procurement/nextStep.ts';
import { orderedValueSummary, type OrderedValueSummary } from '../lib/procurement/orderedValue.ts';

const statusColors: Record<string, string> = {
  'Pending review': CHART_COLOURS.amber,
  Approved: CHART_COLOURS.purple,
  Rejected: CHART_COLOURS.coral,
  'In delivery': CHART_COLOURS.green,
  Returned: CHART_COLOURS.blue,
};
const countStatuses = (records: RequisitionRecord[], statuses: string[]) =>
  records.filter((record) => statuses.includes(record.status)).length;

function periodStart(days: number) {
  const firstDay = kampalaDate(Date.now() - (days - 1) * 86_400_000);
  return new Date(`${firstDay}T00:00:00+03:00`);
}

function OrderedValueGauge({ summary }: { summary: OrderedValueSummary }) {
  return <OverviewGauge percent={summary.percent} caption="Ordered"
    description="Purchase order totals compared with the approved value Procurement holds: ordered value plus the estimates of approved requisitions without an order."
    left={{ value: formatMoney(summary.ordered), label: 'Ordered', description: `${summary.orderCount} purchase ${summary.orderCount === 1 ? 'order' : 'orders'}` }}
    right={{ value: formatMoney(summary.approved), label: 'Approved', description: `${formatMoney(summary.awaiting)} awaiting an order` }} />;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const stepOrder: Record<ProcurementNextStep['tone'], number> = { action: 0, waiting: 1, done: 2 };
const stepTone: Record<ProcurementNextStep['tone'], string> = {
  action: 'border-accent/40 bg-accent/10 text-accent hover:bg-accent hover:text-white',
  waiting: 'border-line bg-surface text-muted hover:text-content',
  done: 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300',
};

/** Catalogue follow-on requests carry no department: they belong to their school or shop. */
const requestOwner = (record: RequisitionRecord) =>
  record.department_name?.trim() || record.shop_name?.trim() || record.campus?.trim() || '';

export function ProcurementOfficerDashboard({ navigate, onOpenStage, onViewRequest }: { navigate: Navigate; onOpenStage?: (stage: string, requisitionId?: number) => void; onViewRequest?: (id: number) => void }) {
  const greeting = useDashboardGreeting();
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [solicitations, setSolicitations] = useState<ProcurementSolicitationRecord[]>([]);
  const [evaluations, setEvaluations] = useState<BidEvaluationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [externalLinks, setExternalLinks] = useState<ExternalApprovalLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [workflowDataLoading, setWorkflowDataLoading] = useState(true);
  const [error, setError] = useState('');
  const [supplierUnavailable, setSupplierUnavailable] = useState(false);
  const [ordersUnavailable, setOrdersUnavailable] = useState(false);
  const [revision, setRevision] = useState(0);
  const [periodDays, setPeriodDays] = useState(30);

  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([
      requisitionsApi.listApproved(controller.signal),
      suppliersApi.listActive(controller.signal),
      purchaseOrdersApi.list(controller.signal),
      evaluationsApi.listSolicitations(controller.signal),
      evaluationsApi.listEvaluations(controller.signal),
      notificationsApi.list(controller.signal),
      externalApprovalsApi.list(controller.signal),
    ]).then(([requisitionResult, supplierResult, ordersResult, solicitationsResult, evaluationsResult, notificationsResult, externalLinksResult]) => {
      if (controller.signal.aborted) return;
      if (requisitionResult.status === 'fulfilled') {
        setRecords(requisitionResult.value.sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
      } else {
        setRecords([]);
        setError(requisitionResult.reason instanceof Error ? requisitionResult.reason.message : 'Requisition data could not be loaded.');
      }
      if (supplierResult.status === 'fulfilled') {
        setSuppliers(supplierResult.value);
      } else {
        setSuppliers([]);
        setSupplierUnavailable(true);
      }
      setOrders(ordersResult.status === 'fulfilled' ? ordersResult.value : []);
      setOrdersUnavailable(ordersResult.status === 'rejected');
      setSolicitations(solicitationsResult.status === 'fulfilled' ? solicitationsResult.value : []);
      setEvaluations(evaluationsResult.status === 'fulfilled' ? evaluationsResult.value : []);
      setNotifications(notificationsResult.status === 'fulfilled' ? notificationsResult.value : []);
      setExternalLinks(externalLinksResult.status === 'fulfilled' ? externalLinksResult.value : []);
    }).finally(() => { if (!controller.signal.aborted) { setLoading(false); setWorkflowDataLoading(false); } });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/')) {
        setLoading(true);
        setWorkflowDataLoading(true);
        setError('');
        setSupplierUnavailable(false);
        setOrdersUnavailable(false);
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  const methodApprovals = records.filter((record) => record.sourcing_status === 'PENDING_APPROVAL').length;
  const readyToSource = records.filter((record) => record.status === 'APPROVED' && (!record.sourcing_status || ['NOT_ASSIGNED', 'DRAFT'].includes(record.sourcing_status))).length;
  const readyForPurchaseOrder = records.filter((record) => record.status === 'APPROVED' && needsPurchaseOrder(record) && (
    (Boolean(record.procurement_rule) && record.sourcing_status === 'APPROVED') || Boolean(record.single_source_purchase)
  )).length;
  const activeSourcing = solicitations.filter((item) => item.effective_status === 'PUBLISHED').length;
  const pendingEvaluations = solicitations.filter((item) => !isDirectResponse(item) && responsesReady(item)
    && !evaluations.some((evaluation) => evaluation.solicitation
      ? evaluation.solicitation === item.id : evaluation.requisition === item.requisition)).length;
  const pendingDispatch = orders.filter((order) => order.delivery_status !== 'SENT').length;
  const failedDispatch = orders.filter((order) => order.delivery_status === 'FAILED').length;
  const queue = useMemo(() => records
    .filter((record) => record.status === 'APPROVED')
    .map((record) => ({ record, step: nextProcurementStep(record, { solicitations, evaluations, orders }) }))
    .sort((a, b) => stepOrder[a.step.tone] - stepOrder[b.step.tone] || b.record.updated_at.localeCompare(a.record.updated_at)),
  [records, solicitations, evaluations, orders]);
  const decisionsToTrack = queue.filter(({ step }) => step.stage === 'Award').length;
  // The row's requisition goes along, so Bid Evaluation opens this one and not the first in its list.
  const openStep = (step: ProcurementNextStep, requisitionId?: number) => (step.stage && onOpenStage ? onOpenStage(step.stage, requisitionId) : navigate(step.page));
  const unreadAlerts = notifications.filter((item) => !item.is_read).length;
  const activeExternalApprovals = externalLinks.filter((item) => item.is_active && !item.is_expired && !item.is_used).length;
  const statusData = [
    { name: 'Pending review', value: methodApprovals },
    { name: 'Approved', value: countStatuses(records, ['APPROVED']) },
    { name: 'Rejected', value: countStatuses(records, ['REJECTED']) },
    { name: 'In delivery', value: countStatuses(records, ['RECEIVED', 'DELIVERED', 'VERIFIED']) },
    { name: 'Returned', value: countStatuses(records, ['RETURNED', 'RETURNED_FOR_REVISION']) },
  ].filter((item) => item.value > 0);
  const departmentData = useMemo(() => {
    const from = periodStart(periodDays).getTime();
    const groups = new Map<string, number>();
    for (const record of records) {
      const created = Date.parse(record.created_at);
      if (!Number.isFinite(created) || created < from) continue;
      const department = requestOwner(record) || 'Unassigned department';
      groups.set(department, (groups.get(department) ?? 0) + 1);
    }
    return [...groups].map(([department, requests]) => ({ department, requests })).sort((a, b) => b.requests - a.requests);
  }, [periodDays, records]);

  const orderedValue = useMemo(() => orderedValueSummary(records, orders), [records, orders]);

  const retry = () => {
    setLoading(true);
    setWorkflowDataLoading(true);
    setError('');
    setSupplierUnavailable(false);
    setOrdersUnavailable(false);
    setRevision((value) => value + 1);
  };
  return (
    <RoleDashboardLayout
      eyebrow="Procurement workspace"
      title={greeting}
      description=""
      className="procurement-role-dashboard procurement-officer-dashboard"
      metrics={[
        { label: 'Approved Requisitions', value: loading ? '…' : records.length, detail: 'Completed approval workflow', icon: LuClipboardList, tone: 'green' },
        { label: 'Purchase Orders', value: workflowDataLoading ? '…' : orders.length, detail: workflowDataLoading ? 'Loading order status' : `${pendingDispatch} awaiting supplier dispatch`, icon: LuShoppingCart, tone: 'violet' },
        { label: 'Ready to Source', value: loading ? '…' : readyToSource, detail: 'Approved requisitions needing a method', icon: LuChartNoAxesColumn, tone: 'amber' },
        { label: 'Active Suppliers', value: loading ? '…' : supplierUnavailable ? '—' : suppliers.length, detail: supplierUnavailable ? 'Supplier records are unavailable' : 'Available supplier records', icon: LuBuilding2, tone: 'blue' },
      ]}
    >
      <div className="proc-dashboard-content">
      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800"><span>{error}</span><button type="button" className="underline" onClick={retry}>Retry</button></div>}

      <div className="overview-bottom procurement-work-grid grid grid-cols-1 gap-4">
        <DashboardPanel title="Approved Requisitions · Next Steps" action={<PanelLink onClick={() => navigate('Requisitions')} />}>
          <DataTable
            label="Approved requisitions and their next steps"
            framed={false}
            minWidthClass="min-w-160"
            rows={queue.slice(0, 6).map(({ record, step }) => ({ ...record, nextStep: step }))}
            rowKey={(row) => row.id}
            loading={loading || workflowDataLoading}
            empty={{ title: 'No approved requisitions are waiting' }}
            columns={[
              {
                key: 'title',
                header: 'Requisition',
                cell: (row) => (
                  <>
                    <button
                      type="button"
                      onClick={() => (onViewRequest ? onViewRequest(row.id) : navigate('Requisitions'))}
                      className="block max-w-[230px] truncate text-left font-semibold text-content hover:underline"
                    >
                      {row.title}
                    </button>
                    <span className="text-xs text-muted">{requestCode(row.id)}</span>
                  </>
                ),
              },
              { key: 'department', header: 'Department', className: 'text-muted', cell: (row) => requestOwner(row) || '—' },
              { key: 'estimate', header: 'Estimate', align: 'end', cell: (row) => formatMoney(requisitionAmount(row)) },
              { key: 'status', header: 'Status', cell: (row) => <StatusBadge status={requisitionStatus(row.status)} /> },
              { key: 'next', header: 'Next step', cell: (row) => <button type="button" onClick={() => openStep(row.nextStep, row.id)} className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${stepTone[row.nextStep.tone]}`} aria-label={`${row.nextStep.label} for ${requestCode(row.id)}`}>{row.nextStep.label}</button> },
              { key: 'updated', header: 'Updated', className: 'text-muted', cell: (row) => formatDate(row.updated_at) },
            ]}
          />
        </DashboardPanel>
        <DashboardPanel title="My Tasks" action={<PanelLink onClick={() => navigate('Requisitions')} />}>
          <div className="procurement-task-list divide-y divide-line">
            {[
              { title: 'Review sourcing method approvals', count: methodApprovals, page: 'Requisitions', detail: 'Awaiting method decision' },
              { title: 'Assign sourcing methods', count: readyToSource, page: 'Requisitions', detail: 'Approved and ready to source' },
              { title: 'Active sourcing activities', count: activeSourcing, page: 'Sourcing & RFQs', detail: 'Published RFQs and RFPs' },
              { title: 'Review pending evaluations', count: pendingEvaluations, page: 'Bid Evaluation', detail: 'Closed competitions to evaluate' },
              { title: 'Track CFO decisions', count: decisionsToTrack, page: 'Bid Evaluation', stage: 'Award', detail: 'Evaluations recommending an award' },
              { title: 'Prepare purchase orders', count: readyForPurchaseOrder, page: 'Purchase Orders', detail: 'Approved and ready to order' },
              { title: 'Dispatch generated orders', count: pendingDispatch, page: 'Purchase Order Tracking', detail: failedDispatch ? `${failedDispatch} failed to send` : 'Saved orders not yet sent' },
              { title: 'Unread procurement alerts', count: unreadAlerts, page: 'Notifications', detail: `${activeExternalApprovals} active external approvals` },
            ].map((task) => <button type="button" key={task.title} onClick={() => ('stage' in task && task.stage && onOpenStage ? onOpenStage(task.stage) : navigate(task.page))} className="relative flex w-full items-start gap-3 py-3 text-left first:pt-1 last:pb-1 hover:bg-surface/70"><span className="min-w-0 flex-1"><strong className="block text-[11px] font-medium text-content">{task.title}</strong><span className="mt-1 block text-xs text-muted">{loading || workflowDataLoading ? 'Loading…' : `${task.count} · ${task.detail}`}</span></span><LuChevronRight size={16} className="mt-1 shrink-0 text-muted" aria-hidden="true" /><span className="sr-only">Open {task.page}</span></button>)}
          </div>
        </DashboardPanel>
      </div>

      <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
        <DashboardPanel title="Approved Requisitions">
          {loading ? <p className="text-xs text-muted">Loading approved requisitions…</p> : statusData.length === 0 ? <p className="text-xs text-muted">No approved requisitions have reached Procurement.</p> : (
            <OverviewStatusChart label="Approved requisitions ready for Procurement" value={records.length} caption="approved" items={statusData.map((item) => ({ ...item, colour: statusColors[item.name] }))} />
          )}
        </DashboardPanel>

        <DashboardPanel title="Requests by Department" action={<label className="relative flex items-center gap-2 text-xs text-muted"><span className="sr-only">Graph period</span><Select aria-label="Requests by department period" value={periodDays} onChange={(event) => setPeriodDays(Number(event.target.value))}><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></Select></label>}>
          <p className="mb-2 mt-0 text-xs text-muted">Requisition counts by department, based on creation date.</p>
          {loading ? <p className="text-xs text-muted">Loading department requests…</p> : departmentData.length === 0 ? <p className="py-10 text-center text-xs text-muted">No department requests in this period.</p> : (
            <div className="h-[190px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={departmentData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" /><XAxis dataKey="department" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} interval={0} angle={departmentData.length > 4 ? -15 : 0} textAnchor={departmentData.length > 4 ? 'end' : 'middle'} height={departmentData.length > 4 ? 45 : 30} /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [value, 'Requests']} /><Bar dataKey="requests" name="Requests" radius={[5, 5, 0, 0]} maxBarSize={48}>{departmentData.map((item, index) => <Cell key={item.department} fill={seriesColour(index)} />)}</Bar></BarChart></ResponsiveContainer></div>
          )}
        </DashboardPanel>

        <DashboardPanel title="Approved Value Ordered">
          <p className="mb-1 mt-0 text-center text-xs text-muted">Purchase orders raised against approved requisitions</p>
          {loading || workflowDataLoading ? <p className="text-xs text-muted">Loading ordered value…</p>
            : error || ordersUnavailable ? <p className="py-8 text-center text-xs text-muted">Ordered value is unavailable because {error ? 'requisitions' : 'purchase orders'} could not be loaded.</p>
            : orderedValue.percent === null ? <p className="py-8 text-center text-xs text-muted">{orderedValue.unpricedCount ? `${plural(orderedValue.unpricedCount, 'approved requisition has', 'approved requisitions have')} no estimate yet, so there is no value to measure.` : 'No approved requisitions or purchase orders yet.'}</p>
            : (
              <>
                <OrderedValueGauge summary={orderedValue} />
                <p className="mb-0 mt-2 text-center text-xs text-muted">
                  {orderedValue.awaitingCount ? `${plural(orderedValue.awaitingCount, 'approved requisition', 'approved requisitions')} (${formatMoney(orderedValue.awaiting)}) awaiting an order` : 'Every approved requisition has a purchase order'}
                  {orderedValue.unpricedCount > 0 && ` · ${plural(orderedValue.unpricedCount, 'without an estimate', 'without estimates')} not counted`}
                </p>
              </>
            )}
        </DashboardPanel>
      </div>

      </div>
    </RoleDashboardLayout>
  );
}
