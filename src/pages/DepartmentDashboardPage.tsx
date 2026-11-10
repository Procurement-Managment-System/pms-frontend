import { useEffect, useMemo, useState } from 'react';
import { LuChartColumn, LuCheck, LuCircleAlert, LuClock3, LuDownload, LuFileText } from 'react-icons/lu';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import {
  getDepartmentDashboard,
  type DepartmentDashboardActivity,
  type DepartmentDashboardRequest,
  type DepartmentDashboardResponse,
} from '../api/department/departmentDashboardApi.ts';
import { ApiError } from '../api/client.ts';
import { DepartmentHeadHeader } from '../components/department-head/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar } from '../components/layout/DepartmentHeadSidebar.tsx';
import { useDepartmentBudget } from '../hooks/department-head/budgets/useDepartmentBudget.ts';
import { formatDate } from '../utils/dateFormatters.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/departmentDashboard.css';
import '../styles/department-head/departmentOverview.css';

const metricIcons = {
  requests: LuFileText,
  pending: LuClock3,
  approved: LuCheck,
  returned: LuCircleAlert,
} as const;

const chartColors = ['#153a70', '#2788ee', '#15956d', '#ef3340', '#f5a400', '#6540d8'];
const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
type DashboardApiError = { status?: number; message: string };

function formatMoney(value: string | number | null | undefined) {
  if (value == null || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 2 }).format(amount)}`
    : '—';
}

function normalizedStatus(status: string) {
  return status.toLowerCase().replaceAll('_', ' ').replace(/\s+/g, ' ').trim();
}

function statusClass(status: string) {
  const value = status.toUpperCase();
  if (value.includes('APPROVED')) return 'status-approved';
  if (value.includes('REJECT') || value.includes('RETURN')) return 'status-rejected';
  if (value.includes('SUBMIT') || value.includes('PENDING')) return 'status-pending';
  return 'status-in-review';
}

function safeRequestCount(data: DepartmentDashboardResponse | null, matcher: RegExp) {
  return Object.entries(data?.requests_by_status ?? {}).reduce(
    (total, [status, count]) => total + (matcher.test(status) ? Number(count) || 0 : 0),
    0,
  );
}

function requestReference(id: number) {
  return `#${id}`;
}

function isRequestActivity(item: DepartmentDashboardActivity) {
  return item.object_type.toLowerCase().includes('requisition');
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
  const [dashboard, setDashboard] = useState<DepartmentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<DashboardApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const { data: budgetSnapshot, loading: budgetLoading, error: budgetError, reload: reloadBudget } = useDepartmentBudget();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    getDepartmentDashboard(10, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setDashboard(response);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError({
          status: reason instanceof ApiError ? reason.status : undefined,
          message: reason instanceof ApiError ? reason.message : 'Unable to load department dashboard data. Please try again.',
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const requests = dashboard?.requests ?? [];
  const approvals = dashboard?.pending_approvals ?? [];
  const activity = dashboard?.recent_activity ?? [];
  const statusCounts = dashboard?.requests_by_status ?? {};
  const statusTotal = Object.values(statusCounts).reduce((sum, count) => sum + (Number(count) || 0), 0);
  const approvedCount = safeRequestCount(dashboard, /APPROV/);
  const returnedCount = safeRequestCount(dashboard, /REJECT|RETURN/);
  const statusSegments = useMemo(
    () => Object.entries(statusCounts)
      .map(([name, value], index) => ({ name: normalizedStatus(name) || name, value: Number(value) || 0, color: chartColors[index % chartColors.length] }))
      .filter((segment) => segment.value > 0),
    [statusCounts],
  );

  const allocated = budgetSnapshot?.allocation ?? null;
  const committed = budgetSnapshot?.committed ?? null;
  const spent = budgetSnapshot?.spent ?? null;
  const remaining = budgetSnapshot?.available ?? null;
  const denominator = allocated != null && allocated > 0 ? allocated : 0;
  const budgetSegments = denominator > 0
    ? [
        { name: 'Committed', amount: Math.max(0, committed ?? 0), color: '#153a70' },
        { name: 'Spent', amount: Math.max(0, spent ?? 0), color: '#2788ee' },
        { name: 'Remaining', amount: Math.max(0, remaining ?? 0), color: '#f5a400' },
      ].filter((segment) => segment.amount > 0)
    : [];
  const budgetStatusMessage = budgetError?.message
    ?? (budgetSnapshot?.allocationUnavailableReason || (budgetLoading ? 'Loading department budget…' : budgetSnapshot ? 'Live budget figures loaded.' : 'Budget information is unavailable.'));

  function downloadReport() {
    const rows: (string | number)[][] = [
      ['Record', 'ID', 'Title / activity', 'Status / action', 'User ID', 'Date', 'Details'],
      ...requests.map((item) => [
        'Request', item.id, item.title, item.status, item.requester_id, formatDate(item.created_at), '',
      ]),
      ...activity.map((item) => [
        'Activity', item.object_id, item.action, item.object_type, item.actor_id ?? '', formatDate(item.created_at), item.details,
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

  const metrics = [
    { label: 'Department Requests', value: dashboard ? String(dashboard.total_requests ?? 0) : '—', note: dashboard ? 'All requests in this department' : 'Waiting for dashboard data', icon: 'requests' as const, tone: 'blue' },
    { label: 'Pending Decisions', value: dashboard ? String(dashboard.pending_approvals_count ?? 0) : '—', note: dashboard ? 'Awaiting your review' : 'Waiting for dashboard data', icon: 'pending' as const, tone: 'green' },
    { label: 'Approved Requests', value: dashboard ? String(approvedCount) : '—', note: dashboard ? 'Based on request status counts' : 'Waiting for dashboard data', icon: 'approved' as const, tone: 'purple' },
    { label: 'Rejected / Returned', value: dashboard ? String(returnedCount) : '—', note: dashboard ? 'Based on request status counts' : 'Waiting for dashboard data', icon: 'returned' as const, tone: 'amber' },
  ];

  return (
    <div className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
      <DepartmentHeadSidebar
        activePage="overview"
        dark={dark}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        toggleTheme={toggleTheme}
        approvalCount={dashboard?.pending_approvals_count ?? 0}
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

        <main className="purchase-main department-head-requests department-overview" aria-busy={loading}>
          <div className="overview-heading">
            <div>
              <p className="overview-breadcrumb">Department Head / Dashboard</p>
              <h1>Overview</h1>
              <p className="overview-subtitle">{dashboard?.department ? `${dashboard.department.name} (${dashboard.department.code}) · ` : ''}Key insights and real-time updates for your department's procurement activities.</p>
            </div>
            <div className="overview-heading-actions">
              <button className="overview-button overview-button-secondary" type="button" onClick={onOpenReports}>
                <LuChartColumn size={16} aria-hidden="true" /> View Reports
              </button>
              <button className="overview-button overview-button-primary" type="button" onClick={downloadReport} disabled={!dashboard}>
                <LuDownload size={16} aria-hidden="true" /> Download Report
              </button>
            </div>
          </div>

          {error && <div className="overview-api-message is-error" role="alert" data-http-status={error.status}>
            <span>{error.status ? `HTTP ${error.status} · ` : ''}{error.message}</span>
            <button type="button" onClick={() => setReloadKey((value) => value + 1)}>Retry</button>
          </div>}
          {loading && <p className="overview-api-message" role="status">Loading department dashboard…</p>}

          <section className="overview-metrics" aria-label="Department performance summary">
            {metrics.map((metric) => {
              const Icon = metricIcons[metric.icon];
              return (
                <article className="overview-card overview-metric-card" key={metric.label}>
                  <span className={`overview-metric-icon tone-${metric.tone}`}><Icon size={20} aria-hidden="true" /></span>
                  <div className="overview-metric-copy">
                    <p>{metric.label}</p>
                    <strong>{metric.value}</strong>
                    <small className="metric-note">{metric.note}</small>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="overview-chart-grid" aria-label="Budget and request status charts">
            <article className="overview-card overview-chart-card overview-budget-card">
              <div className="overview-card-heading">
                <div><h2>Department Budget</h2><p>Live allocation, commitments, spending and remaining balance.</p></div>
                <button className="overview-more-button" type="button" aria-label="Budget details" onClick={onOpenBudgets}><span aria-hidden="true">⋮</span></button>
              </div>
              <div className="budget-chart-content">
                <div className="overview-donut-block">
                  <div className="overview-donut" role="img" aria-label={budgetSegments.length ? 'Department budget committed, spent and remaining' : 'Department budget amounts unavailable'}>
                    {budgetSegments.length > 0 && <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={budgetSegments} dataKey="amount" nameKey="name" innerRadius="69%" outerRadius="98%" paddingAngle={1} stroke="none">{budgetSegments.map((segment) => <Cell key={segment.name} fill={segment.color} />)}</Pie></PieChart></ResponsiveContainer>}
                    <strong>{budgetSegments.length && budgetSnapshot?.utilizationPercent != null ? `${Math.round(budgetSnapshot.utilizationPercent)}%` : '—'}</strong>
                  </div>
                  <ul className="overview-legend">
                    {budgetSegments.length ? budgetSegments.map((segment) => <li key={segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{denominator ? `${Math.round(segment.amount / denominator * 100)}%` : '—'}</strong></li>) : <li><i style={{ background: '#f5a400' }} /><span>Amounts unavailable</span><strong>—</strong></li>}
                  </ul>
                </div>
                <div className="budget-allocation">
                  <span className="overview-stat-label">Allocated</span>
                  <strong className="overview-allocation-total">{formatMoney(allocated)}</strong>
                  <span className="overview-stat-label">Spent · Available</span>
                  <span>{formatMoney(spent)} · {formatMoney(remaining)}</span>
                  <small className="overview-budget-state" role={budgetError ? 'alert' : 'status'} data-http-status={budgetError?.status}>
                    {budgetError?.status ? `HTTP ${budgetError.status} · ` : ''}{budgetStatusMessage}{budgetSnapshot?.financialYear ? ` · ${budgetSnapshot.financialYear.name}` : ''}
                  </small>
                  {budgetError && <button className="overview-link-button" type="button" onClick={reloadBudget}>Retry budget data</button>}
                </div>
              </div>
            </article>

            <article className="overview-card overview-chart-card overview-approval-card">
              <div className="overview-card-heading">
                <div><h2>Request Status</h2><p>Department-wide request counts by status.</p></div>
                <button className="overview-more-button" type="button" aria-label="Open requests" onClick={onOpenRequests}><span aria-hidden="true">⋮</span></button>
              </div>
              <div className="approval-chart-content">
                <div className="overview-donut-block">
                  <div className="overview-donut" role="img" aria-label={`Request status: ${statusTotal} total requests`}>
                    {statusSegments.length > 0 && <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusSegments} dataKey="value" nameKey="name" innerRadius="69%" outerRadius="98%" paddingAngle={1} stroke="none">{statusSegments.map((segment) => <Cell key={segment.name} fill={segment.color} />)}</Pie></PieChart></ResponsiveContainer>}
                    <strong>{loading && !dashboard ? '—' : statusTotal}<small>Total</small></strong>
                  </div>
                  <ul className="overview-legend">
                    {statusSegments.length ? statusSegments.slice(0, 5).map((segment) => <li key={segment.name}><i style={{ background: segment.color }} /><span>{segment.name}</span><strong>{statusTotal ? `${Math.round(segment.value / statusTotal * 100)}%` : '—'}</strong></li>) : <li><i style={{ background: '#2788ee' }} /><span>{loading ? 'Loading statuses…' : 'No request status data'}</span><strong>—</strong></li>}
                  </ul>
                </div>
                <div className="approval-month-stat"><span>Awaiting your review</span><strong>{dashboard ? dashboard.pending_approvals_count : '—'}</strong><p>Pending approvals</p><small>{approvals.length} shown in the list below</small></div>
              </div>
            </article>
          </section>

          <section className="overview-middle-grid">
            <article className="overview-card overview-activity-card">
              <div className="overview-card-heading">
                <div><h2>Recent Requests</h2><p>Latest department requests available from the dashboard service.</p></div>
                <button className="overview-button overview-view-activity" type="button" onClick={onOpenRequests}>View All Requests</button>
              </div>
              <div className="overview-table-scroll">
                <table className="overview-activity-table">
                  <thead><tr><th>Date</th><th>Request ID</th><th>Title</th><th>Requester ID</th><th>Status</th><th>Approval Level ID</th><th>Action</th></tr></thead>
                  <tbody>
                    {loading && !dashboard ? <tr><td colSpan={7}>Loading requests…</td></tr> : requests.length ? requests.map((item: DepartmentDashboardRequest) => (
                      <tr key={item.id}>
                        <td>{formatDate(item.created_at)}</td><td>{requestReference(item.id)}</td><td>{item.title || 'Untitled request'}</td><td>Requester ID: {item.requester_id}</td>
                        <td><span className={`overview-status ${statusClass(item.status)}`}>{normalizedStatus(item.status) || 'Unknown'}</span></td><td>{item.current_level_id ?? '—'}</td>
                        <td><button className="overview-link-button" type="button" onClick={() => onOpenRequest(String(item.id))} aria-label={`View request ${item.id}`}>View</button></td>
                      </tr>
                    )) : <tr><td colSpan={7}>No recent requests are available.</td></tr>}
                  </tbody>
                </table>
              </div>

              <div className="overview-card-heading overview-secondary-table-heading">
                <div><h2>Recent Activity</h2><p>Audit activity recorded for the department and its requests.</p></div>
              </div>
              <div className="overview-table-scroll">
                <table className="overview-activity-table">
                  <thead><tr><th>Date</th><th>Action</th><th>Details</th><th>Object</th><th>User ID</th><th>Object ID</th><th>Open</th></tr></thead>
                  <tbody>
                    {loading && !dashboard ? <tr><td colSpan={7}>Loading activity…</td></tr> : activity.length ? activity.map((item) => (
                      <tr key={item.id}>
                        <td>{formatDate(item.created_at)}</td><td>{normalizedStatus(item.action) || '—'}</td><td>{item.details || '—'}</td><td>{item.object_type || '—'}</td><td>{item.actor_id == null ? 'Unknown user' : `User ID: ${item.actor_id}`}</td><td>{item.object_id || '—'}</td>
                        <td>{isRequestActivity(item) && item.object_id ? <button className="overview-link-button" type="button" onClick={() => onOpenRequest(item.object_id)} aria-label={`Open activity record ${item.object_id}`}>View</button> : '—'}</td>
                      </tr>
                    )) : <tr><td colSpan={7}>No recent activity is available.</td></tr>}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          <section className="overview-bottom-grid">
            <article className="overview-card overview-workload-card">
              <div className="overview-card-heading"><div><h2>Requests by Status</h2><p>Counts returned by the department dashboard endpoint.</p></div><button className="overview-more-button" type="button" aria-label="View requests by status" onClick={onOpenRequests}><span aria-hidden="true">⋮</span></button></div>
              <ul className="overview-workload-list">
                {Object.entries(statusCounts).length ? Object.entries(statusCounts).map(([status, count]) => <li key={status}><span>{normalizedStatus(status)}</span><i><b style={{ width: `${statusTotal ? Math.max(0, Math.min(100, Number(count) / statusTotal * 100)) : 0}%` }} /></i><strong>{Number(count) || 0}</strong></li>) : <li><span>{loading ? 'Loading statuses…' : 'No status counts available'}</span><strong>—</strong></li>}
              </ul>
            </article>
            <article className="overview-card overview-followup-card">
              <div className="overview-card-heading"><div><h2>Pending Approvals</h2><p>Requests currently awaiting your department review.</p></div><button className="overview-more-button" type="button" aria-label="Open approvals" onClick={onOpenApprovals}><span aria-hidden="true">⋮</span></button></div>
              <ul className="overview-followup-list">
                {loading && !dashboard ? <li><span className="followup-copy"><strong>Loading approvals…</strong></span></li> : approvals.length ? approvals.map((item) => <li key={item.id}><span className="followup-copy"><strong>{requestReference(item.id)} · {item.title || 'Untitled request'}</strong><small>Requester ID: {item.requester_id} · {formatDate(item.created_at)}</small></span><span className="overview-followup-badge tone-warning">{normalizedStatus(item.status)}</span></li>) : <li><span className="followup-copy"><strong>No pending approvals</strong><small>There are no requests awaiting your review.</small></span></li>}
              </ul>
            </article>
          </section>
          {dashboard && <p className="overview-demo-note">{dashboard.department.name} · {dashboard.department.code} · Department ID {dashboard.department.id}</p>}
        </main>
      </div>
    </div>
  );
}
