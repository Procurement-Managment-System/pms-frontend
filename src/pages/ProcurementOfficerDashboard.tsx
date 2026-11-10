import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LuArrowUpRight,
  LuBuilding2,
  LuChartNoAxesColumn,
  LuClipboardList,
  LuFileCheck2,
  LuPlus,
  LuShoppingCart,
} from 'react-icons/lu';
import {
  requisitionsApi,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { procurementBudgetSummaryApi, type ProcurementBudgetSummary } from '../api/procurement/budgetSummary.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { Card } from '../components/ui/Card.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';

const dashboardColors = ['#f5bd4f', '#8d75ed', '#f58c70', '#4caf73', '#56a3d9'];
const statusColors: Record<string, string> = {
  'Pending review': '#f5bd4f',
  Approved: '#8d75ed',
  Rejected: '#f58c70',
  'In delivery': '#4caf73',
  Returned: '#56a3d9',
};
const countStatuses = (records: RequisitionRecord[], statuses: string[]) =>
  records.filter((record) => statuses.includes(record.status)).length;

function periodStart(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days + 1);
  date.setHours(0, 0, 0, 0);
  return date;
}

const ugx = (value: number | string) =>
  new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(Number(value));

function BudgetUtilizationGauge({ summary }: { summary: ProcurementBudgetSummary }) {
  const used = Number(summary.used);
  const utilization = summary.utilization_percent == null ? null : Number(summary.utilization_percent);
  const gaugePercent = utilization == null ? 0 : Math.max(0, Math.min(100, utilization));
  const segments = Array.from({ length: 21 }, (_, index) => {
    const progress = (index + 0.5) / 21 * 100;
    const angle = -90 + index / 20 * 180;
    return { angle, active: progress <= gaugePercent };
  });

  return (
    <div className="flex h-full flex-col justify-between" title={summary.calculation_basis}>
      <div className="relative mx-auto h-[132px] w-full max-w-[220px]">
        <svg viewBox="0 0 200 112" className="absolute inset-0 h-full w-full" role="img" aria-label={`Budget utilization ${utilization == null ? 'unavailable' : `${utilization.toFixed(0)} percent`}`}>
          {segments.map(({ angle, active }, index) => (
            <rect key={index} x="96" y="14" width="8" height="17" rx="4" transform={`rotate(${angle} 100 100)`} fill={active ? '#365a41' : '#edf0ed'} />
          ))}
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <strong className="text-2xl font-semibold leading-none text-content">{utilization == null ? '—' : `${utilization.toFixed(0)}%`}</strong>
          <span className="mt-1 text-[10px] text-muted">Utilized</span>
        </div>
      </div>
      <div className="mt-1 flex items-start justify-between gap-3 text-[10px]">
        <div><strong className="block text-xs font-semibold text-content">{ugx(summary.used)}</strong><span className="text-muted">Used</span></div>
        <div className="text-right"><strong className="block text-xs font-semibold text-content">{ugx(summary.allocated)}</strong><span className="text-muted">Total</span></div>
      </div>
      <p className="mb-0 mt-3 flex justify-between border-t border-line pt-2 text-[10px]"><span className="text-muted">Available</span><strong className="text-content">{ugx(summary.available)}</strong></p>
    </div>
  );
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
      requisitionsApi.listAll(controller.signal),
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

  const submitted = countStatuses(records, ['SUBMITTED']);
  const methodApprovals = records.filter((record) => record.sourcing_status === 'PENDING_APPROVAL').length;
  const readyToSource = records.filter((record) => record.status === 'APPROVED' && (!record.sourcing_status || ['NOT_ASSIGNED', 'DRAFT'].includes(record.sourcing_status))).length;
  const readyForPurchaseOrder = records.filter((record) => record.status === 'APPROVED' && Boolean(record.procurement_rule) && record.sourcing_status === 'APPROVED').length;
  const deliveryIssues = countStatuses(records, ['DISPUTED']);
  const statusData = [
    { name: 'Pending review', value: submitted },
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
      className="procurement-officer-dashboard"
      actions={<button type="button" onClick={() => navigate('Create Requisition')} className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"><LuPlus size={15} />New Request</button>}
      metrics={[
        { label: 'Purchase Requisitions', value: loading ? '…' : records.length, detail: 'All requisition records', icon: LuClipboardList, tone: 'green' },
        { label: 'Purchase Orders', value: '—', detail: 'Count is not available from the current API', icon: LuShoppingCart, tone: 'violet' },
        { label: 'Ready to Source', value: loading ? '…' : readyToSource, detail: 'Approved requisitions needing a method', icon: LuChartNoAxesColumn, tone: 'amber' },
        { label: 'Active Suppliers', value: loading ? '…' : supplierUnavailable ? '—' : suppliers.length, detail: supplierUnavailable ? 'Supplier records are unavailable' : 'Available supplier records', icon: LuBuilding2, tone: 'blue' },
      ]}
    >
      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800"><span>{error}</span><button type="button" className="underline" onClick={retry}>Retry</button></div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title="Requisition Status" className="min-h-[250px]">
          {loading ? <p className="text-xs text-muted">Loading requisition status…</p> : statusData.length === 0 ? <p className="text-xs text-muted">No requisitions are available for the chart.</p> : (
            <div className="grid min-h-[190px] grid-cols-[minmax(130px,1fr)_minmax(120px,1fr)] items-center gap-3">
              <div className="relative h-[185px] min-w-0">
                <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke="none">{statusData.map((item) => <Cell key={item.name} fill={statusColors[item.name]} />)}</Pie><Tooltip formatter={(value) => [value, 'Requisitions']} /></PieChart></ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><strong className="text-xl text-content">{records.length}</strong><span className="text-[10px] text-muted">requisitions</span></div>
              </div>
              <ul className="m-0 list-none space-y-3 p-0">{statusData.map(({ name, value }) => <li key={name} className="flex items-center justify-between gap-2 border-b border-line pb-2 text-[11px] last:border-0"><span className="flex min-w-0 items-center gap-2 text-muted"><i className="size-2 shrink-0 rounded-full" style={{ backgroundColor: statusColors[name] }} />{name}</span><strong className="text-content">{value}</strong></li>)}</ul>
            </div>
          )}
        </Card>

        <Card title="Requests by Department" className="min-h-[250px]" action={<label className="flex items-center gap-2 text-[10px] text-muted"><span className="sr-only">Graph period</span><select aria-label="Requests by department period" value={periodDays} onChange={(event) => setPeriodDays(Number(event.target.value))} className="rounded-md border border-line bg-panel px-2 py-1.5 text-content"><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></select></label>}>
          <p className="mb-2 mt-0 text-[10px] text-muted">Requisition counts by department, based on creation date.</p>
          {loading ? <p className="text-xs text-muted">Loading department requests…</p> : departmentData.length === 0 ? <p className="py-10 text-center text-xs text-muted">No department requests in this period.</p> : (
            <div className="h-[190px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={departmentData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" /><XAxis dataKey="department" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} interval={0} angle={departmentData.length > 4 ? -15 : 0} textAnchor={departmentData.length > 4 ? 'end' : 'middle'} height={departmentData.length > 4 ? 45 : 30} /><YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [value, 'Requests']} /><Bar dataKey="requests" name="Requests" radius={[5, 5, 0, 0]} maxBarSize={48}>{departmentData.map((item, index) => <Cell key={item.department} fill={dashboardColors[index % dashboardColors.length]} />)}</Bar></BarChart></ResponsiveContainer></div>
          )}
        </Card>

        <Card title="Budget Utilization" className="min-h-[250px]">
          {budgetLoading ? <p className="text-xs text-muted">Loading budget utilization…</p> : budgetError ? <p role="alert" className="text-xs text-rose-700">{budgetError}</p> : budgetSummary ? (
            budgetSummary.utilization_percent == null ? <p className="py-8 text-center text-xs text-muted">No budget allocation is configured{budgetSummary.financial_year ? ` for ${budgetSummary.financial_year}` : ' for a financial year'}.</p> : (
              <>
                {budgetSummary.financial_year && <p className="mb-1 mt-0 text-center text-[10px] text-muted">{budgetSummary.financial_year}</p>}
                <BudgetUtilizationGauge summary={budgetSummary} />
              </>
            )
          ) : <p className="text-xs text-muted">Budget utilization is unavailable.</p>}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <Card title="Recent Requisitions" action={<button type="button" onClick={() => navigate('Requisitions')} className="text-xs font-semibold text-emerald-800 hover:underline">View all <LuArrowUpRight className="inline" size={13} /></button>}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 font-medium">Requisition</th>
                  <th className="py-2 font-medium">Department</th>
                  <th className="py-2 font-medium">Estimate</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {loading ? Array.from({ length: 4 }, (_, index) => (
                  <tr key={`loading-${index}`} className="border-b border-line last:border-0" aria-hidden="true">
                    <td className="py-3 pr-3"><span className="block h-3 w-32 animate-pulse rounded bg-surface" /></td>
                    <td className="py-3 pr-3"><span className="block h-3 w-20 animate-pulse rounded bg-surface" /></td>
                    <td className="py-3 pr-3"><span className="block h-3 w-16 animate-pulse rounded bg-surface" /></td>
                    <td className="py-3 pr-3"><span className="block h-5 w-16 animate-pulse rounded-full bg-surface" /></td>
                    <td className="py-3"><span className="block h-3 w-16 animate-pulse rounded bg-surface" /></td>
                  </tr>
                )) : records.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-xs text-muted">No requisitions are available.</td></tr>
                ) : records.slice(0, 5).map((row) => (
                  <tr key={row.id} className="border-b border-line last:border-0">
                    <td className="py-3 pr-3"><button type="button" onClick={() => navigate('Requisitions')} className="block max-w-[230px] truncate text-left font-semibold text-content hover:underline">{row.title}</button><span className="text-[10px] text-muted">{requestCode(row.id)}</span></td>
                    <td className="py-3 pr-3 text-muted">{row.department_name || '—'}</td>
                    <td className="py-3 pr-3 text-content">{row.estimated_total == null ? '—' : new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(Number(row.estimated_total))}</td>
                    <td className="py-3 pr-3"><span className="rounded-full bg-surface px-2 py-1 text-[10px] font-medium">{row.status_display || row.status}</span></td>
                    <td className="py-3 text-muted">{new Date(row.updated_at).toLocaleDateString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="My Tasks" action={<button type="button" onClick={() => navigate('Requisitions')} className="text-xs font-semibold text-emerald-800 hover:underline">View all <LuArrowUpRight className="inline" size={13} /></button>}>
          <div className="divide-y divide-line">
            {[
              { title: 'Review submitted requisitions', count: submitted, page: 'Requisitions', detail: 'In approval workflow' },
              { title: 'Review sourcing method approvals', count: methodApprovals, page: 'Requisitions', detail: 'Awaiting method decision' },
              { title: 'Assign sourcing methods', count: readyToSource, page: 'Requisitions', detail: 'Approved and ready to source' },
              { title: 'Prepare purchase orders', count: readyForPurchaseOrder, page: 'Purchase Orders', detail: 'Ready for PO preparation' },
              { title: 'Resolve delivery disputes', count: deliveryIssues, page: 'Deliveries', detail: 'Disputed deliveries' },
            ].map((task) => <button type="button" key={task.title} onClick={() => navigate(task.page)} className="flex w-full items-start gap-3 py-3 text-left first:pt-1 last:pb-1 hover:bg-surface/70"><span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded border border-line bg-panel" aria-hidden="true" /> <span className="min-w-0 flex-1"><strong className="block text-[11px] font-medium text-content">{task.title}</strong><span className="mt-1 block text-[10px] text-muted">{loading ? 'Loading…' : `${task.count} · ${task.detail}`}</span></span><span className="sr-only">Open {task.page}</span></button>)}
          </div>
        </Card>
      </div>
    </RoleDashboardLayout>
  );
}
