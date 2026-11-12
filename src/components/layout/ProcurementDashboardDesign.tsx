import { useState } from 'react';
import { LuArrowUpRight, LuCheck, LuCoins, LuLayers3, LuShoppingCart, LuCircleCheck, LuPlus } from 'react-icons/lu';
import { OverviewGauge, OverviewStatusChart } from './OverviewCharts.tsx';
import { Card } from '../ui/Card.tsx';
import { RoleDashboardLayout } from './RoleDashboardLayout.tsx';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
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

function DepartmentBudgetGauge() {
  const { data, loading, error, reload } = useDepartmentBudget(undefined, false);
  if (loading) return <p className="m-0 p-5 text-center text-xs text-muted" role="status">Loading department budget…</p>;
  if (error) return <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 p-4 text-center text-xs text-muted" role="alert"><span>{error.message}</span><button type="button" onClick={reload} className="rounded-md border border-line px-3 py-1.5 font-semibold text-content hover:bg-table">Retry</button></div>;
  if (!data) return <p className="m-0 p-5 text-center text-xs text-muted">Department budget is unavailable.</p>;

  return <div>
    <OverviewGauge
      percent={data.utilizationPercent}
      caption="Utilized"
      left={{ value: formatBudgetAmount(data.spent ?? null), label: 'Spent' }}
      right={{ value: formatBudgetAmount(data.allocation), label: 'Allocated' }}
      description={`${data.department.name}${data.financialYear ? ` · ${data.financialYear.name}` : ''}`}
    />
    {data.allocationUnavailableReason && <p className="mb-0 mt-2 text-center text-[10px] text-muted">{data.allocationUnavailableReason}</p>}
    {data.available != null && <p className="mb-0 mt-2 text-center text-[10px] text-muted">Available balance: {formatBudgetAmount(data.available)}</p>}
  </div>;
}

export function ProcurementDashboardDesign({ audience, onNewRequest, onApprovals, onPurchaseOrders }: { audience: 'department' | 'finance'; onNewRequest?: () => void; onApprovals?: () => void; onPurchaseOrders?: () => void }) {
  const [completedTasks, setCompletedTasks] = useState([false, false, true]);
  const finance = audience === 'finance';
  const dashboardProjects = finance ? financeProjects : projects;
  const dashboardTasks = finance ? financeTasks : tasks;
  return <RoleDashboardLayout
    eyebrow={finance ? 'Finance workspace' : 'Department Head workspace'}
    title="Overview"
    description="A quick look at your procurements, approvals and spend."
    className="procurement-role-dashboard"
    actions={!finance && <button type="button" onClick={onNewRequest} className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"><LuPlus size={15} />New Request</button>}
    metrics={[
      { label: finance ? 'Payment Requests' : 'Purchase Requests', value: '24', detail: '+14% from last month', icon: LuShoppingCart, tone: 'green' },
      { label: finance ? 'Payment Approvals' : 'Approvals', value: '8', detail: '+33% from last month', icon: LuCircleCheck, tone: 'violet' },
      { label: finance ? 'Payments Processed' : 'Open Requests', value: '17', detail: '+6% from last month', icon: LuLayers3, tone: 'amber' },
      { label: 'Total Spend', value: 'UGX 63,400,000', detail: '+12% from last month', icon: LuCoins, tone: 'blue' },
    ]}
  >
    <div className="proc-dashboard-content">
      <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title={finance ? 'Payment Status' : 'Request Status'} className="min-h-[250px]">
          <OverviewStatusChart label={finance ? 'Payment status distribution' : 'Request status distribution'} value="73%" items={[
            { name: 'Pending', value: 3, colour: '#f5bd4f' },
            { name: 'Approved', value: 18, colour: '#9980fa' },
            { name: 'Rejected', value: 3, colour: '#ff9b7b' },
          ]} />
        </Card>
        <Card title={finance ? 'Spend by Cost Centre' : 'Spend by Department'} className="min-h-[250px]">
          <div className="proc-bar-chart"><div className="axis"><span>30M</span><span>20M</span><span>10M</span><span>0</span></div>{(finance ? [['Administration', '38%'], ['ICT', '83%'], ['Operations', '55%']] : [['IT', '38%'], ['Marketing', '83%'], ['Office', '55%']]).map(([name, height], index) => <div className="proc-bar-wrap" key={name}><i className={`proc-bar bar-${index}`} style={{ height }}/><small>{name}</small></div>)}</div>
        </Card>
        <Card title="Budget Utilization" className="min-h-[250px]">
          {finance
            ? <OverviewGauge percent={68} caption="Utilized" left={{ value: 'UGX 136,000,000', label: 'Used' }} right={{ value: 'UGX 200,000,000', label: 'Total' }} />
            : <DepartmentBudgetGauge />}
        </Card>
      </div>
      <div className="overview-bottom grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <Card title={finance ? 'Recent Payments' : 'Recent Projects'} action={<button type="button" onClick={finance ? onPurchaseOrders : onApprovals} className="text-xs font-semibold text-emerald-800 hover:underline">View all <LuArrowUpRight className="inline" size={13}/></button>}>
          <div className="overflow-x-auto"><table className="proc-project-table w-full min-w-[500px] text-left text-xs"><thead><tr className="border-b border-line text-muted"><th>{finance ? 'Payment' : 'Project'}</th><th>{finance ? 'Amount' : 'Value'}</th><th>Status</th><th>{finance ? 'Paid On' : 'Updated'}</th><th/></tr></thead><tbody>{dashboardProjects.map((project) => <tr key={project.code} className="border-b border-line last:border-0"><td><span className="proc-project-code">{project.code}</span>{project.title}</td><td>{project.amount}</td><td><span className={`proc-pill ${project.tone}`}><i/> {project.status}</span></td><td>{project.date}</td><td><button type="button" className="proc-more" aria-label={`More options for ${project.title}`}>···</button></td></tr>)}</tbody></table></div>
        </Card>
        <Card title={finance ? 'Finance Tasks' : 'My Tasks'} action={<button type="button" onClick={onApprovals} className="text-xs font-semibold text-emerald-800 hover:underline">View all <LuArrowUpRight className="inline" size={13}/></button>}>
          <div className="divide-y divide-line">{dashboardTasks.map(([title, due], index) => <div className={`proc-task-row ${completedTasks[index] ? 'completed' : ''}`} key={title}><button type="button" className="proc-checkbox" role="checkbox" aria-checked={completedTasks[index]} aria-label={`${completedTasks[index] ? 'Mark incomplete' : 'Mark complete'}: ${title}`} onClick={() => setCompletedTasks((current) => current.map((value, taskIndex) => taskIndex === index ? !value : value))}>{completedTasks[index] && <LuCheck/>}</button><span>{title}<small>{completedTasks[index] ? 'Completed' : due}</small></span></div>)}</div>
        </Card>
      </div>
    </div>
  </RoleDashboardLayout>;
}
