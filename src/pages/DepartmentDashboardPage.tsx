import { useEffect, useState } from 'react';
import {
  LuArrowDownRight,
  LuArrowUpRight,
  LuChartColumn,
  LuCheck,
  LuCircleAlert,
  LuClock3,
  LuDownload,
  LuFileText,
  LuHourglass,
} from 'react-icons/lu';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { DepartmentHeadHeader } from '../components/department-head/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar } from '../components/layout/DepartmentHeadSidebar.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { departmentHeadOverview, formatOverviewUgx } from '../data/departmentHeadOverview.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/departmentDashboard.css';
import '../styles/department-head/departmentOverview.css';

const metricIcons = {
  requests: LuFileText,
  pending: LuClock3,
  complete: LuCheck,
  time: LuHourglass,
} as const;

const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;

function requestActivity(record: RequisitionRecord) {
  const dateValue = record.updated_at || record.submitted_at || record.created_at;
  const parsedDate = dateValue ? new Date(dateValue) : null;
  const date = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
  const amount = record.estimated_total == null
    ? record.items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0), 0)
    : Number(record.estimated_total);
  const status = record.status === 'SUBMITTED'
    ? 'Pending'
    : ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status)
      ? 'Approved'
      : ['REJECTED', 'RETURNED', 'RETURNED_FOR_REVISION'].includes(record.status)
        ? 'Rejected'
        : record.status_display || record.status;

  return {
    date,
    reference: `REQ-${String(record.id).padStart(4, '0')}`,
    title: record.title || 'Untitled request',
    requester: record.requester_name || '—',
    amount: Number.isFinite(amount) ? amount : 0,
    status,
    requestId: record.id,
  };
}

export function DepartmentDashboardPage({
  dark,
  toggleTheme,
  onOpenRequests,
  onOpenApprovals,
  onOpenBudgets,
  onOpenReports,
  onOpenPurchaseOrders,
  onOpenHelp,
  onOpenProfile,
  onOpenRequest,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests: () => void;
  onOpenApprovals: () => void;
  onOpenBudgets?: () => void;
  onOpenReports: () => void;
  onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void;
  onOpenProfile?: () => void;
  onOpenRequest: (id: string) => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activityRecords, setActivityRecords] = useState<RequisitionRecord[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi.listAll(controller.signal)
      .then((records) => {
        if (!controller.signal.aborted) setActivityRecords(records);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setActivityError(reason instanceof Error ? reason.message : 'Recent requests could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setActivityLoading(false);
      });
    return () => controller.abort();
  }, []);

  const activity = activityRecords
    .slice()
    .sort((left, right) => Date.parse(right.updated_at || right.submitted_at || right.created_at) - Date.parse(left.updated_at || left.submitted_at || left.created_at))
    .slice(0, 5)
    .map(requestActivity);

  function downloadReport() {
    const rows = [
      ['Date', 'Reference', 'Title', 'Requester', 'Amount', 'Status'],
      ...activity.map((item) => [
        item.date,
        item.reference,
        item.title,
        item.requester,
        formatOverviewUgx(item.amount),
        item.status,
      ]),
    ];
    const content = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'greenhill-department-overview.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const budgetSegments = departmentHeadOverview.budget.segments;
  const approvalSegments = departmentHeadOverview.approvals.segments;

  return (
    <div className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
      <DepartmentHeadSidebar
        activePage="overview"
        dark={dark}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        toggleTheme={toggleTheme}
        approvalCount={Number(departmentHeadOverview.metrics[1].value)}
        onNavigate={(page) => {
          if (page === 'approvals') onOpenApprovals();
          else if (page === 'budgets') onOpenBudgets?.();
          else if (page === 'reports') onOpenReports();
          else if (page === 'requests') onOpenRequests();
          else if (page === 'purchase-orders') onOpenPurchaseOrders?.();
          else if (page === 'profile') onOpenProfile?.();
          else if (page === 'help') onOpenHelp?.();
        }}
      />

      <div className="purchase-content">
        <DepartmentHeadHeader onOpenMenu={() => setMobileNavOpen((open) => !open)} onOpenProfile={onOpenProfile} />

        <main className="purchase-main department-head-requests department-overview">
          <div className="overview-heading">
            <div>
              <p className="overview-breadcrumb">Department Head / Dashboard</p>
              <h1>Overview</h1>
              <p className="overview-subtitle">Key insights and real-time updates for your department's procurement activities.</p>
            </div>
            <div className="overview-heading-actions">
              <button className="overview-button overview-button-secondary" type="button" onClick={onOpenReports}>
                <LuChartColumn size={16} aria-hidden="true" /> View Reports
              </button>
              <button className="overview-button overview-button-primary" type="button" onClick={downloadReport}>
                <LuDownload size={16} aria-hidden="true" /> Download Report
              </button>
            </div>
          </div>

          <section className="overview-metrics" aria-label="Department performance summary">
            {departmentHeadOverview.metrics.map((metric) => {
              const Icon = metricIcons[metric.icon];
              const TrendIcon = metric.trend === 'up' ? LuArrowUpRight : metric.trend === 'down' ? LuArrowDownRight : LuCircleAlert;
              return (
                <article className="overview-card overview-metric-card" key={metric.label}>
                  <span className={`overview-metric-icon tone-${metric.tone}`}><Icon size={20} aria-hidden="true" /></span>
                  <div className="overview-metric-copy">
                    <p>{metric.label}</p>
                    <strong>{metric.value}</strong>
                    <small className={`metric-note ${metric.trend === 'attention' ? 'note-warning' : ''}`}>
                      {metric.trend !== 'attention' && <TrendIcon size={14} aria-hidden="true" />}
                      {metric.note}
                    </small>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="overview-chart-grid" aria-label="Budget and approval charts">
            <article className="overview-card overview-chart-card overview-budget-card">
              <div className="overview-card-heading">
                <div><h2>Budget Utilisation</h2><p>Current financial year allocation and spending across your department.</p></div>
                <button className="overview-more-button" type="button" aria-label="Budget utilisation details" onClick={onOpenBudgets}><span aria-hidden="true">⋮</span></button>
              </div>
              <div className="budget-chart-content">
                <div className="overview-donut-block">
                  <div className="overview-donut" role="img" aria-label="Budget utilisation: 72 percent committed, 18 percent spent, 10 percent available">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={budgetSegments} dataKey="value" nameKey="name" innerRadius="69%" outerRadius="98%" paddingAngle={1} stroke="none">
                          {budgetSegments.map((segment) => <Cell key={segment.name} fill={segment.color} />)}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <strong>72%</strong>
                  </div>
                  <ul className="overview-legend">
                    {budgetSegments.map((segment) => <li key={segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{segment.value}%</strong></li>)}
                  </ul>
                </div>
                <div className="budget-allocation">
                  <span className="overview-stat-label">Total Allocation</span>
                  <strong className="overview-allocation-total">{formatOverviewUgx(departmentHeadOverview.budget.total)}</strong>
                  <span className="overview-stat-label">Committed</span>
                  <span>{formatOverviewUgx(departmentHeadOverview.budget.committed)}</span>
                  <div className="overview-progress-row"><i><b style={{ width: `${departmentHeadOverview.budget.utilization}%` }} /></i><strong>72%</strong></div>
                </div>
              </div>
            </article>

            <article className="overview-card overview-chart-card overview-approval-card">
              <div className="overview-card-heading">
                <div><h2>Approval Activity</h2><p>Status of requests in your approval workflow.</p></div>
                <button className="overview-more-button" type="button" aria-label="Approval activity details" onClick={onOpenApprovals}><span aria-hidden="true">⋮</span></button>
              </div>
              <div className="approval-chart-content">
                <div className="overview-donut-block">
                  <div className="overview-donut" role="img" aria-label="Approval activity: 24 total, 50 percent approved, 8 percent rejected, 42 percent in review">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={approvalSegments} dataKey="value" nameKey="name" innerRadius="69%" outerRadius="98%" paddingAngle={1} stroke="none">
                          {approvalSegments.map((segment) => <Cell key={segment.name} fill={segment.color} />)}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <strong>24<small>Total</small></strong>
                  </div>
                  <ul className="overview-legend">
                    {approvalSegments.map((segment) => <li key={segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{segment.value}%</strong></li>)}
                  </ul>
                </div>
                <div className="approval-month-stat"><span>This Month</span><strong>24</strong><p>Requests processed</p><small><LuArrowUpRight size={14} aria-hidden="true" /> 8 more than last month</small></div>
              </div>
            </article>
          </section>

          <section className="overview-middle-grid">
            <article className="overview-card overview-activity-card">
              <div className="overview-card-heading">
                <div><h2>Recent Activity</h2><p>Latest procurement requests and updates from your department.</p></div>
                <button className="overview-button overview-view-activity" type="button" onClick={onOpenRequests}>View All Activity</button>
              </div>
              <div className="overview-table-scroll">
                <table className="overview-activity-table">
                  <thead><tr><th>Date</th><th>Reference</th><th>Title</th><th>Requester</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {activityLoading ? (
                      <tr><td colSpan={7}>Loading recent requests…</td></tr>
                    ) : activity.length ? activity.map((item) => (
                      <tr key={item.reference}>
                        <td>{item.date}</td><td>{item.reference}</td><td>{item.title}</td><td>{item.requester}</td><td>{formatOverviewUgx(item.amount)}</td>
                        <td><span className={`overview-status status-${item.status.toLowerCase().replace(' ', '-')}`}>{item.status}</span></td>
                        <td><button className="overview-link-button" type="button" onClick={() => onOpenRequest(String(item.requestId))} aria-label={`View ${item.reference}`}>View</button></td>
                      </tr>
                    )) : (
                      <tr><td colSpan={7}>{activityError || 'No recent requests are available.'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

          </section>

          <section className="overview-bottom-grid">
            <article className="overview-card overview-workload-card">
              <div className="overview-card-heading"><div><h2>Workload by Stage</h2><p>Live status of all requests in your department's workflow.</p></div><button className="overview-more-button" type="button" aria-label="View requests by stage" onClick={onOpenRequests}><span aria-hidden="true">⋮</span></button></div>
              <ul className="overview-workload-list">
                {departmentHeadOverview.workload.map((item) => <li key={item.stage}><span>{item.stage}</span><i><b style={{ width: `${item.count / 4 * 100}%` }} /></i><strong>{item.count}</strong></li>)}
              </ul>
            </article>
            <article className="overview-card overview-followup-card">
              <div className="overview-card-heading"><div><h2>Follow-up List</h2><p>Items that need your attention.</p></div><button className="overview-more-button" type="button" aria-label="Open requests" onClick={onOpenRequests}><span aria-hidden="true">⋮</span></button></div>
              <ul className="overview-followup-list">
                {departmentHeadOverview.followUps.map((item) => <li key={item.reference}><span className="followup-copy"><strong>{item.reference} – {item.title}</strong><small>{item.detail}</small></span><span className={`overview-followup-badge tone-${item.tone}`}>{item.badge}</span></li>)}
              </ul>
            </article>
          </section>
          <p className="overview-demo-note">Department Head Overview · Sample dashboard data</p>
        </main>
      </div>
    </div>
  );
}
