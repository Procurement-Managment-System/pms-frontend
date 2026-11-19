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
  LuChartNoAxesColumn,
  LuClipboardList,
  LuPlus,
  LuShoppingCart,
} from 'react-icons/lu';
import {
  requisitionsApi,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { procurementBudgetSummaryApi, type ProcurementBudgetSummary } from '../api/procurement/budgetSummary.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { DashboardPanel, PanelLink } from '../components/dashboard/index.ts';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { CHART_COLOURS, seriesColour } from '../lib/chart/colours.ts';
import { Button } from '../design-system/ui/index.ts';
import { DataTable } from '../components/data/index.ts';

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
  const date = new Date();
  date.setDate(date.getDate() - days + 1);
  date.setHours(0, 0, 0, 0);
  return date;
}

function BudgetUtilizationGauge({ summary }: { summary: ProcurementBudgetSummary }) {
  const utilization = summary.utilization_percent == null ? null : Number(summary.utilization_percent);
  return <OverviewGauge percent={utilization} caption="Utilized" description={summary.calculation_basis}
    left={{ value: formatMoney(summary.used), label: 'Used', description: `Available: ${formatMoney(summary.available)}` }}
    right={{ value: formatMoney(summary.allocated), label: 'Total' }} />;
}

export function ProcurementOfficerDashboard({ navigate }: { navigate: Navigate }) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [supplierUnavailable, setSupplierUnavailable] = useState(false);
  const [budgetSummary, setBudgetSummary] = useState<ProcurementBudgetSummary | null>(null);
  const [budgetLoading, setBudgetLoading] = useState(true);
  const [budgetError, setBudgetError] = useState('');
  const [revision, setRevision] = useState(0);
  const [periodDays, setPeriodDays] = useState(30);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setBudgetLoading(true);
    setError('');
    setBudgetError('');
    setSupplierUnavailable(false);
    Promise.allSettled([
      requisitionsApi.listApproved(controller.signal),
      suppliersApi.listActive(controller.signal),
      procurementBudgetSummaryApi.get(controller.signal),
    ]).then(([requisitionResult, supplierResult, budgetResult]) => {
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
      if (budgetResult.status === 'fulfilled') {
        setBudgetSummary(budgetResult.value);
      } else {
        setBudgetSummary(null);
        setBudgetError(budgetResult.reason instanceof Error ? budgetResult.reason.message : 'Budget summary could not be loaded.');
      }
    }).finally(() => { if (!controller.signal.aborted) { setLoading(false); setBudgetLoading(false); } });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/')) setRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  const methodApprovals = records.filter((record) => record.sourcing_status === 'PENDING_APPROVAL').length;
  const readyToSource = records.filter((record) => record.status === 'APPROVED' && (!record.sourcing_status || ['NOT_ASSIGNED', 'DRAFT'].includes(record.sourcing_status))).length;
  const readyForPurchaseOrder = records.filter((record) => record.status === 'APPROVED' && Boolean(record.procurement_rule) && record.sourcing_status === 'APPROVED').length;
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
      const department = record.department_name?.trim() || 'Unassigned department';
      groups.set(department, (groups.get(department) ?? 0) + 1);
    }
    return [...groups].map(([department, requests]) => ({ department, requests })).sort((a, b) => b.requests - a.requests);
  }, [periodDays, records]);

  const retry = () => setRevision((value) => value + 1);
  return (
    <RoleDashboardLayout
      eyebrow="Procurement workspace"
      title="Overview"
      description="A quick look at requisitions, purchase orders, sourcing activity and supplier readiness."
      className="procurement-role-dashboard procurement-officer-dashboard"
      actions={<Button iconStart={<LuPlus aria-hidden="true" />} onClick={() => navigate('Create Requisition')}>New Request</Button>}
      metrics={[
        { label: 'Approved Requisitions', value: loading ? '…' : records.length, detail: 'Completed approval workflow', icon: LuClipboardList, tone: 'green' },
        { label: 'Purchase Orders', value: '—', detail: 'Count is not available from the current API', icon: LuShoppingCart, tone: 'violet' },
        { label: 'Ready to Source', value: loading ? '…' : readyToSource, detail: 'Approved requisitions needing a method', icon: LuChartNoAxesColumn, tone: 'amber' },
        { label: 'Active Suppliers', value: loading ? '…' : supplierUnavailable ? '—' : suppliers.length, detail: supplierUnavailable ? 'Supplier records are unavailable' : 'Available supplier records', icon: LuBuilding2, tone: 'blue' },
      ]}
    >
      <div className="proc-dashboard-content">
      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800"><span>{error}</span><button type="button" className="underline" onClick={retry}>Retry</button></div>}

      <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
        <DashboardPanel title="Approved Requisitions">
          {loading ? <p className="text-xs text-muted">Loading approved requisitions…</p> : statusData.length === 0 ? <p className="text-xs text-muted">No approved requisitions have reached Procurement.</p> : (
            <OverviewStatusChart label="Approved requisitions ready for Procurement" value={records.length} caption="approved" items={statusData.map((item) => ({ ...item, colour: statusColors[item.name] }))} />
          )}
        </DashboardPanel>

        <DashboardPanel title="Requests by Department" action={<label className="flex items-center gap-2 text-[10px] text-muted"><span className="sr-only">Graph period</span><select aria-label="Requests by department period" value={periodDays} onChange={(event) => setPeriodDays(Number(event.target.value))} className="rounded-md border border-line bg-panel px-2 py-1.5 text-content"><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></select></label>}>
          <p className="mb-2 mt-0 text-[10px] text-muted">Requisition counts by department, based on creation date.</p>
          {loading ? <p className="text-xs text-muted">Loading department requests…</p> : departmentData.length === 0 ? <p className="py-10 text-center text-xs text-muted">No department requests in this period.</p> : (
            <div className="h-[190px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={departmentData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" /><XAxis dataKey="department" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} interval={0} angle={departmentData.length > 4 ? -15 : 0} textAnchor={departmentData.length > 4 ? 'end' : 'middle'} height={departmentData.length > 4 ? 45 : 30} /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [value, 'Requests']} /><Bar dataKey="requests" name="Requests" radius={[5, 5, 0, 0]} maxBarSize={48}>{departmentData.map((item, index) => <Cell key={item.department} fill={seriesColour(index)} />)}</Bar></BarChart></ResponsiveContainer></div>
          )}
        </DashboardPanel>

        <DashboardPanel title="Budget Utilization">
          {budgetLoading ? <p className="text-xs text-muted">Loading budget utilization…</p> : budgetError ? <p role="alert" className="text-xs text-rose-700">{budgetError}</p> : budgetSummary ? (
            budgetSummary.utilization_percent == null ? <p className="py-8 text-center text-xs text-muted">No budget allocation is configured{budgetSummary.financial_year ? ` for ${budgetSummary.financial_year}` : ' for a financial year'}.</p> : (
              <>
                {budgetSummary.financial_year && <p className="mb-1 mt-0 text-center text-[10px] text-muted">{budgetSummary.financial_year}</p>}
                <BudgetUtilizationGauge summary={budgetSummary} />
              </>
            )
          ) : <p className="text-xs text-muted">Budget utilization is unavailable.</p>}
        </DashboardPanel>
      </div>

      <div className="overview-bottom grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <DashboardPanel title="Recent Approved Requisitions" action={<PanelLink onClick={() => navigate('Requisitions')} />}>
          <DataTable
            label="Recent approved requisitions"
            framed={false}
            minWidthClass="min-w-135"
            rows={records.slice(0, 5)}
            rowKey={(row) => row.id}
            loading={loading}
            empty={{ title: 'No requisitions yet' }}
            columns={[
              {
                key: 'title',
                header: 'Requisition',
                cell: (row) => (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate('Requisitions')}
                      className="block max-w-[230px] truncate text-left font-semibold text-content hover:underline"
                    >
                      {row.title}
                    </button>
                    <span className="text-xs text-muted">{requestCode(row.id)}</span>
                  </>
                ),
              },
              { key: 'department', header: 'Department', className: 'text-muted', cell: (row) => row.department_name || '—' },
              { key: 'estimate', header: 'Estimate', align: 'end', cell: (row) => formatMoney(row.estimated_total) },
              { key: 'status', header: 'Status', cell: (row) => <StatusBadge status={requisitionStatus(row.status)} /> },
              { key: 'updated', header: 'Updated', className: 'text-muted', cell: (row) => formatDate(row.updated_at) },
            ]}
          />
        </DashboardPanel>
        <DashboardPanel title="My Tasks" action={<PanelLink onClick={() => navigate('Requisitions')} />}>
          <div className="divide-y divide-line">
            {[
              { title: 'Review sourcing method approvals', count: methodApprovals, page: 'Requisitions', detail: 'Awaiting method decision' },
              { title: 'Assign sourcing methods', count: readyToSource, page: 'Requisitions', detail: 'Approved and ready to source' },
              { title: 'Prepare purchase orders', count: readyForPurchaseOrder, page: 'Purchase Orders', detail: 'Ready for PO preparation' },
            ].map((task) => <button type="button" key={task.title} onClick={() => navigate(task.page)} className="flex w-full items-start gap-3 py-3 text-left first:pt-1 last:pb-1 hover:bg-surface/70"><span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded border border-line bg-panel" aria-hidden="true" /> <span className="min-w-0 flex-1"><strong className="block text-[11px] font-medium text-content">{task.title}</strong><span className="mt-1 block text-[10px] text-muted">{loading ? 'Loading…' : `${task.count} · ${task.detail}`}</span></span><span className="sr-only">Open {task.page}</span></button>)}
          </div>
        </DashboardPanel>
      </div>
      </div>
    </RoleDashboardLayout>
  );
}
