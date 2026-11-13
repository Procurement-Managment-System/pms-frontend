import { useEffect, useState } from 'react';
import { LuArrowUpRight, LuCheck, LuCoins, LuLayers3, LuShoppingCart, LuCircleCheck, LuCircleAlert, LuClock3, LuPlus } from 'react-icons/lu';
import { OverviewGauge, OverviewStatusChart } from './OverviewCharts.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';
import { Card } from '../ui/Card.tsx';
import { RoleDashboardLayout } from './RoleDashboardLayout.tsx';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import { getDepartmentDashboard, type DepartmentDashboardResponse } from '../../api/department/departmentDashboardApi.ts';
import './procurementDashboardDesign.css';

const projects = [
  { code: 'SC', title: 'Cloud Server Licenses', amount: 'UGX 12,500,000', status: 'Approved', date: 'Feb 18, 2025', tone: 'green' },
  { code: 'MS', title: 'Marketing Software', amount: 'UGX 8,900,000', status: 'Pending', date: 'Feb 17, 2025', tone: 'amber' },
  { code: 'OF', title: 'Office Furniture', amount: 'UGX 6,200,000', status: 'Approved', date: 'Feb 14, 2025', tone: 'green' },
];

const tasks = [
  ['Review 3 pending requests', 'Due today'],
  ['Approve marketing software', 'Due Feb 20, 2025'],
  ['Update budget for Q2', 'Completed'],
];

const financeProjects = [
  { code: 'SC', title: 'Cloud Server License Payment', amount: 'UGX 12,500,000', status: 'Paid', date: 'Feb 18, 2025', tone: 'green' },
  { code: 'MS', title: 'Marketing Software Payment', amount: 'UGX 8,900,000', status: 'Pending', date: 'Feb 17, 2025', tone: 'amber' },
  { code: 'OF', title: 'Office Furniture Payment', amount: 'UGX 6,200,000', status: 'Paid', date: 'Feb 14, 2025', tone: 'green' },
];

const financeTasks = [
  ['Review pending payment requests', 'Due today'],
  ['Process vendor payments', 'Due Feb 20, 2025'],
  ['Reconcile accounts for Q2', 'Completed'],
];

const spendAmountLabel = (amount: number) => new Intl.NumberFormat('en-UG', {
  maximumFractionDigits: 0,
}).format(amount);

function DepartmentSpendChart() {
  const { data, loading, error, reload } = useDepartmentBudget(undefined, false);
  if (loading) return <p className="m-0 p-5 text-center text-xs text-muted" role="status">Loading department spend…</p>;
  if (error) return <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 p-4 text-center text-xs text-muted" role="alert"><span>{error.message}</span><button type="button" onClick={reload} className="rounded-md border border-line px-3 py-1.5 font-semibold text-content hover:bg-table">Retry</button></div>;
  if (!data || data.allocation == null || data.spent == null) return <p className="m-0 p-5 text-center text-xs text-muted">Department spend figures are unavailable.</p>;

  const maxAmount = Math.max(data.allocation, data.spent, 1);
  const bars = [
    { name: 'Spent', amount: data.spent },
    { name: 'Allocated', amount: data.allocation },
  ];
  return <div className="proc-bar-chart"><div className="axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0</span></div>{bars.map(({ name, amount }, index) => <div className="proc-bar-wrap" key={name}><div className="proc-bar" style={{ height: `${Math.max((amount / maxAmount) * 100, 1)}%` }} tabIndex={0} aria-label={`${name}: UGX ${spendAmountLabel(amount)}`} aria-describedby={`department-spend-tooltip-${index}`}><span className="proc-bar-tooltip" id={`department-spend-tooltip-${index}`} role="tooltip"><strong>{name}</strong><small>UGX {spendAmountLabel(amount)}</small></span></div><small>{name}</small></div>)}</div>;
}

function DepartmentBudgetGauge() {
  const { data, loading, error, reload } = useDepartmentBudget(undefined, false);
  if (loading) return <p className="m-0 p-5 text-center text-xs text-muted" role="status">Loading department budget…</p>;
  if (error) return <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 p-4 text-center text-xs text-muted" role="alert"><span>{error.message}</span><button type="button" onClick={reload} className="rounded-md border border-line px-3 py-1.5 font-semibold text-content hover:bg-table">Retry</button></div>;
  if (!data) return <p className="m-0 p-5 text-center text-xs text-muted">Department budget is unavailable.</p>;

  return <div>
    <OverviewGauge
      percent={data.utilizationPercent ?? null}
      caption="Utilized"
      left={{ value: formatBudgetAmount(data.spent ?? null), label: 'Spent' }}
      right={{ value: formatBudgetAmount(data.allocation), label: 'Allocated' }}
      description={`${data.department.name}${data.financialYear ? ` · ${data.financialYear.name}` : ''}`}
    />
    {data.allocationUnavailableReason && <p className="mb-0 mt-2 text-center text-[10px] text-muted">{data.allocationUnavailableReason}</p>}
    {data.available != null && <p className="mb-0 mt-2 text-center text-[10px] text-muted">Available balance: {formatBudgetAmount(data.available)}</p>}
  </div>;
}

export function ProcurementDashboardDesign({ audience, onNewRequest, onApprovals, onPurchaseOrders, onRequests, onOpenRequest, onPendingApprovalsCount }: { audience: 'department' | 'finance'; onNewRequest?: () => void; onApprovals?: () => void; onPurchaseOrders?: () => void; onRequests?: () => void; onOpenRequest?: (id: string) => void; onPendingApprovalsCount?: (count: number) => void }) {
  const [completedTasks, setCompletedTasks] = useState([false, false, true]);
  const [departmentData, setDepartmentData] = useState<DepartmentDashboardResponse | null>(null);
  const [departmentLoading, setDepartmentLoading] = useState(audience === 'department');
  const [departmentError, setDepartmentError] = useState('');
  const [departmentRevision, setDepartmentRevision] = useState(0);
  const finance = audience === 'finance';
  const dashboardProjects = finance ? financeProjects : projects;
  const dashboardTasks = finance ? financeTasks : tasks;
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
  const requestsByStatus = departmentData?.requests_by_status ?? {};
  const rejectedReturnedRequests = (requestsByStatus.REJECTED ?? 0)
    + (requestsByStatus.RETURNED_FOR_REVISION ?? 0)
    + (requestsByStatus.RETURNED ?? 0);
  const recentRequests = departmentData?.requests ?? [];
  useEffect(() => {
    onPendingApprovalsCount?.(departmentData?.pending_approvals_count ?? 0);
  }, [departmentData, onPendingApprovalsCount]);
  const departmentStatusItems = Object.entries(requestsByStatus).filter(([, value]) => value > 0).map(([name, value]) => ({
    name: name.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
    value,
    colour: name === 'APPROVED' ? '#9980fa' : ['REJECTED', 'CANCELLED'].includes(name) ? '#ff9b7b' : '#f5bd4f',
  }));
  const retryDepartmentDashboard = () => setDepartmentRevision((value) => value + 1);
  const statusTone = (status: string) => ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(status) ? 'green' : 'amber';
  return <RoleDashboardLayout
    eyebrow={finance ? 'Finance workspace' : 'Department Head workspace'}
    title="Overview"
    description="A quick look at your procurements, approvals and spend."
    className="procurement-role-dashboard"
    actions={!finance && <button type="button" onClick={onNewRequest} className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"><LuPlus size={15} />New Request</button>}
      metrics={[
      { label: finance ? 'Payment Requests' : 'Purchase Requests', value: finance ? '24' : departmentLoading ? '…' : departmentData?.total_requests ?? '—', detail: finance ? '+14% from last month' : departmentData?.department.name ?? (departmentError ? 'Unavailable' : 'Department requests'), icon: LuShoppingCart, tone: 'green' },
      { label: finance ? 'Payment Approvals' : 'Approvals', value: finance ? '8' : departmentLoading ? '…' : departmentData?.pending_approvals_count ?? '—', detail: finance ? '+33% from last month' : 'Awaiting your review', icon: LuCircleCheck, tone: 'violet' },
      { label: finance ? 'Payments Processed' : 'Rejected/Returned', value: finance ? '17' : departmentLoading ? '…' : departmentData ? rejectedReturnedRequests : '—', detail: finance ? '+6% from last month' : 'Rejected or returned requests', icon: finance ? LuLayers3 : LuCircleAlert, tone: 'amber' },
      { label: finance ? 'Total Spend' : 'Pending Approvals', value: finance ? 'UGX 63,400,000' : departmentLoading ? '…' : departmentData?.pending_approvals_count ?? '—', detail: finance ? '+12% from last month' : 'Awaiting your review', icon: finance ? LuCoins : LuClock3, tone: 'blue' },
    ]}
  >
    <div className="proc-dashboard-content">
      <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title={finance ? 'Payment Status' : 'Request Status'} className="min-h-[250px]">
          {!finance && departmentLoading ? <p className="p-5 text-center text-xs text-muted" role="status">Loading request status…</p> : !finance && departmentError ? <div className="p-5 text-center text-xs text-muted" role="alert">{departmentError}<button type="button" className="ml-2 font-semibold underline" onClick={retryDepartmentDashboard}>Retry</button></div> : <OverviewStatusChart label={finance ? 'Payment status distribution' : 'Request status distribution'} value={finance ? '73%' : departmentData?.total_requests ?? 0} caption={finance ? undefined : 'requests'} neutral={!finance} items={finance ? [
            { name: 'Pending', value: 3, colour: '#f5bd4f' },
            { name: 'Approved', value: 18, colour: '#9980fa' },
            { name: 'Rejected', value: 3, colour: '#ff9b7b' },
          ] : departmentStatusItems} />}
        </Card>
        <Card title={finance ? 'Spend by Cost Centre' : 'Department Spend'} className="min-h-[250px]">
          {finance ? <div className="proc-bar-chart"><div className="axis"><span>30M</span><span>20M</span><span>10M</span><span>0</span></div>{[['Administration', '38%'], ['ICT', '83%'], ['Operations', '55%']].map(([name, height], index) => <div className="proc-bar-wrap" key={name}><i className={`proc-bar bar-${index}`} style={{ height }}/><small>{name}</small></div>)}</div> : <DepartmentSpendChart />}
        </Card>
        <Card title="Budget Utilization" className="min-h-[250px]">
          {finance
            ? <OverviewGauge percent={68} caption="Utilized" left={{ value: 'UGX 136,000,000', label: 'Used' }} right={{ value: 'UGX 200,000,000', label: 'Total' }} />
            : <DepartmentBudgetGauge />}
        </Card>
      </div>
      <div className="overview-bottom grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <Card title={finance ? 'Recent Payments' : 'Recent Requests'} action={<button type="button" onClick={finance ? onPurchaseOrders : onRequests} className="text-xs font-semibold text-emerald-800 hover:underline">View all <LuArrowUpRight className="inline" size={13}/></button>}>
          <div className="overflow-x-auto"><table className="proc-project-table w-full min-w-[500px] text-left text-xs"><thead><tr className="border-b border-line text-muted"><th>{finance ? 'Payment' : 'Request'}</th><th>{finance ? 'Amount' : 'Value'}</th><th>Status</th><th>{finance ? 'Paid On' : 'Created'}</th><th/></tr></thead><tbody>{finance ? dashboardProjects.map((project) => <tr key={project.code} className="border-b border-line last:border-0"><td><span className="proc-project-code">{project.code}</span>{project.title}</td><td>{project.amount}</td><td>{finance ? <FinanceStatusBadge status={project.status}/> : <span className={`proc-pill ${project.tone}`}><i/> {project.status}</span>}</td><td>{project.date}</td><td/></tr>) : departmentLoading ? <tr><td colSpan={5} className="py-8 text-center text-muted">Loading recent requests…</td></tr> : departmentError ? <tr><td colSpan={5} className="py-8 text-center text-muted">Requests unavailable. <button className="underline" onClick={retryDepartmentDashboard}>Retry</button></td></tr> : recentRequests.length ? recentRequests.slice(0, 5).map((row) => <tr key={row.id} className="border-b border-line last:border-0"><td><button type="button" onClick={() => onOpenRequest?.(String(row.id))} className="text-left hover:underline"><span className="proc-project-code">{String(row.id).slice(-2)}</span>{row.title}</button></td><td>—</td><td><span className={`proc-pill ${statusTone(row.status)}`}><i/> {row.status.replaceAll('_', ' ')}</span></td><td>{new Date(row.created_at).toLocaleDateString('en-GB')}</td><td/></tr>) : <tr><td colSpan={5} className="py-8 text-center text-muted">No requests are available.</td></tr>}</tbody></table></div>
        </Card>
        <Card title={finance ? 'Finance Tasks' : 'My Tasks'} action={<button type="button" onClick={onApprovals} className="text-xs font-semibold text-emerald-800 hover:underline">View all <LuArrowUpRight className="inline" size={13}/></button>}>
          <div className="divide-y divide-line">{finance ? dashboardTasks.map(([title, due], index) => <div className={`proc-task-row ${completedTasks[index] ? 'completed' : ''}`} key={title}><button type="button" className="proc-checkbox" role="checkbox" aria-checked={completedTasks[index]} aria-label={`${completedTasks[index] ? 'Mark incomplete' : 'Mark complete'}: ${title}`} onClick={() => setCompletedTasks((current) => current.map((value, taskIndex) => taskIndex === index ? !value : value))}>{completedTasks[index] && <LuCheck/>}</button><span>{title}<small>{completedTasks[index] ? 'Completed' : due}</small></span></div>) : departmentLoading ? <p className="py-6 text-center text-xs text-muted">Loading approvals…</p> : departmentError ? <p className="py-6 text-center text-xs text-muted">Approvals unavailable.</p> : departmentData?.pending_approvals.length ? departmentData.pending_approvals.slice(0, 5).map((row) => <button type="button" key={row.id} onClick={onApprovals} className="flex w-full items-center gap-3 py-3 text-left first:pt-1 hover:bg-surface/70"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-violet-50 text-[10px] font-semibold text-violet-700">{String(row.id).slice(-2)}</span><span className="min-w-0 flex-1 truncate text-[11px] font-medium text-content">{row.title}<small className="mt-1 block text-[10px] font-normal text-muted">Submitted {new Date(row.created_at).toLocaleDateString('en-GB')}</small></span><LuArrowUpRight size={13}/></button>) : <p className="py-6 text-center text-xs text-muted">No pending approvals.</p>}</div>
        </Card>
      </div>
    </div>
  </RoleDashboardLayout>;
}
