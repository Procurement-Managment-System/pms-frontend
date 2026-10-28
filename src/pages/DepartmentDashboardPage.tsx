import { useEffect, useMemo, useState } from 'react';
import { requestWithoutAuth } from '../api/client.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { DepartmentHeadHeader } from '../components/department-head/DepartmentHeadHeader.tsx';
import { LuActivity, LuArrowRight, LuChartColumn } from 'react-icons/lu';
import { DepartmentHeadSidebar } from '../components/layout/DepartmentHeadSidebar.tsx';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/departmentDashboard.css';

type DepartmentDashboardResponse = {
  department: { id: number; name: string; code: string };
  total_requests: number;
  requests_by_status: Record<string, number>;
  requests: { id: number; title: string; status: string; requester_id: number; current_level_id: number | null; created_at: string }[];
  pending_approvals_count: number;
  pending_approvals: { id: number; title: string; status: string; requester_id: number; current_level_id: number | null; created_at: string }[];
  budget: { department_id: number; managed_by: string; status: string; available: boolean; allocated: string | null; committed: string | null; spent: string | null; remaining: string | null; reason: string };
  recent_activity: { id: number; actor_id: number | null; action: string; details: string; object_type: string; object_id: string; created_at: string }[];
};

type DepartmentOption = { id: number; name: string; code: string; is_active: boolean; head: { id: number | string } | null };

type Request = {
  id: number;
  title: string;
  status: 'Awaiting review' | 'In progress' | 'Approved' | 'Returned' | 'Rejected' | 'Draft';
  date: string;
};

function requestStatus(status: string, isPendingApproval: boolean): Request['status'] {
  if (isPendingApproval) return 'Awaiting review';
  switch (status) {
    case 'DRAFT': return 'Draft';
    case 'APPROVED': return 'Approved';
    case 'RETURNED_FOR_REVISION': return 'Returned';
    case 'REJECTED': return 'Rejected';
    default: return 'In progress';
  }
}

function requestDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function formatUgx(value: string | null | undefined) {
  return value == null ? '—' : `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(Number(value))}`;
}

export function DepartmentDashboardPage({
  dark,
  toggleTheme,
  onOpenRequests,
  onOpenApprovals,
  onOpenReports,
  onOpenPurchaseOrders,
  onOpenBudgets,
  onOpenHelp,
  onOpenProfile,
  onOpenRequest,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests: () => void;
  onOpenApprovals: () => void;
  onOpenReports: () => void;
  onOpenPurchaseOrders: () => void;
  onOpenBudgets: () => void;
  onOpenHelp: () => void;
  onOpenProfile: () => void;
  onOpenRequest: (id: string) => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DepartmentDashboardResponse | null>(null);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [departmentsLoaded, setDepartmentsLoaded] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<number | null>(null);
  const [dashboardError, setDashboardError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void listRecords<DepartmentOption>('/api/departments/', controller.signal, true)
      .then((records) => {
        if (controller.signal.aborted) return;
        const active = records.filter((department) => department.is_active);
        setDepartments(active);
        const saved = Number(window.localStorage.getItem('greenhill.department.overview'));
        const savedDepartment = active.find((department) => department.id === saved);
        const headed = active.filter((department) => department.head !== null);
        const automatic = headed.length === 1 ? headed[0] : active.length === 1 ? active[0] : undefined;
        const selected = savedDepartment ?? automatic;
        setSelectedDepartment(selected?.id ?? null);
        setDepartmentsLoaded(true);
        if (!selected && active.length > 1) setDashboardError('Choose a department to load its overview.');
        else if (!active.length) setDashboardError('No active departments are available.');
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setDepartmentsLoaded(true);
          setDashboardError(error instanceof Error ? error.message : 'Departments could not be loaded.');
        }
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!departmentsLoaded) return;
    if (selectedDepartment === null) {
      setDashboard(null);
      if (departments.length) setDashboardError('Choose a department to load its overview.');
      return;
    }
    const controller = new AbortController();
    setDashboard(null);
    setDashboardError('');
    window.localStorage.setItem('greenhill.department.overview', String(selectedDepartment));
    const query = new URLSearchParams({ department: String(selectedDepartment), limit: '10' });
    void requestWithoutAuth<DepartmentDashboardResponse>(`/api/department/dashboard/?${query}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setDashboard(data); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setDashboardError(error instanceof Error ? error.message : 'Department overview could not be loaded.');
      });
    return () => controller.abort();
  }, [departments, departmentsLoaded, selectedDepartment]);
  const pendingIds = useMemo(() => new Set((dashboard?.pending_approvals ?? []).map((item) => item.id)), [dashboard]);
  const requestRows = new Map(
    [...(dashboard?.requests ?? []), ...(dashboard?.pending_approvals ?? [])].map((item) => [item.id, item]),
  );
  const requests: Request[] = [...requestRows.values()].map((item) => ({
    id: item.id,
    title: item.title,
    status: requestStatus(item.status, pendingIds.has(item.id)),
    date: requestDate(item.created_at),
  }));
  const pending = requests.filter((item) => item.status === 'Awaiting review');
  const completed = requests.filter((item) => item.status === 'Approved');
  const returned = requests.filter((item) => item.status === 'Returned' || item.status === 'Rejected');
  const departmentReview = pending;
  const approvalCount = dashboard?.pending_approvals_count ?? 0;
  const totalRequests = dashboard?.total_requests ?? 0;
  const inProgressCount = Math.max(
    0,
    (dashboard?.requests_by_status.SUBMITTED ?? 0) - approvalCount,
  );
  const sourcingCount = dashboard?.requests_by_status.APPROVED ?? 0;
  const fulfilmentCount = (dashboard?.requests_by_status.RECEIVED ?? 0)
    + (dashboard?.requests_by_status.DELIVERED ?? 0)
    + (dashboard?.requests_by_status.DISPUTED ?? 0);
  const budgetAllocation = Number(dashboard?.budget.allocated ?? 0);
  const budgetCommitted = Number(dashboard?.budget.committed ?? 0);
  const budgetUtilization = budgetAllocation > 0 ? budgetCommitted / budgetAllocation * 100 : null;
  const recentActivity = dashboard?.recent_activity ?? [];

  return (
    <div
      className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}
    >
      
<DepartmentHeadSidebar
  activePage="overview"
  dark={dark}
  mobileOpen={mobileNavOpen}
  onCloseMobile={() => setMobileNavOpen(false)}
  toggleTheme={toggleTheme}
  approvalCount={approvalCount}
  onNavigate={(page) => {
    switch (page) {
      case 'overview':
        break;

      case 'approvals':
        onOpenApprovals();
        break;

      case 'requests':
        onOpenRequests();
        break;

      case 'purchase-orders':
        onOpenPurchaseOrders();
        break;

      case 'reports':
        onOpenReports();
        break;

      case 'budgets':
        onOpenBudgets();
        break;
      case 'profile':
        onOpenProfile();
        break;
      case 'help':
        onOpenHelp();
        break;
    }
  }}
/>


      <div className="purchase-content">
        <DepartmentHeadHeader onOpenMenu={() => setMobileNavOpen((open) => !open)} onOpenProfile={onOpenProfile} />

        <main className="purchase-main department-head-requests department-dashboard-main">
          <div className="purchase-heading">
            <div>
              <p className="department-head-breadcrumb">Department Head / Overview</p>
              <h1>Overview</h1>
              <p>{dashboard?.department.name ?? departments.find((department) => department.id === selectedDepartment)?.name ?? 'Department'} department</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
            {departments.length > 1 && <label className="text-[10px] text-muted">Department <select className="ml-1 rounded border border-line bg-panel px-2 py-1.5 text-content" aria-label="Select overview department" value={selectedDepartment ?? ''} onChange={(event) => setSelectedDepartment(event.target.value ? Number(event.target.value) : null)}><option value="">Select department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>}
            <button
               className="purchase-button purchase-button-outline"
              type="button"
              onClick={onOpenReports}
            >
              <LuChartColumn size={15} /> View reports
            </button>
            </div>
          </div>
          {dashboardError && <p className="department-dashboard-preview" role="alert">{dashboardError}</p>}

          <section className="department-dashboard-summary" aria-label="Department request summary">
            <article>
              <span>Department requests</span>
              <strong>{dashboard ? totalRequests : '—'}</strong>
              <small>Department requests</small>
            </article>
            <article>
              <span>Pending decisions</span>
              <strong>{dashboard ? approvalCount : '—'}</strong>
              <small>Awaiting department or finance action</small>
            </article>
            <article>
              <span>Approved</span>
              <strong>{dashboard ? dashboard.requests_by_status.APPROVED ?? completed.length : '—'}</strong>
              <small>Approved requests</small>
            </article>
            <article>
              <span>Rejected / returned</span>
              <strong>{dashboard ? (dashboard.requests_by_status.RETURNED_FOR_REVISION ?? 0) + (dashboard.requests_by_status.REJECTED ?? 0) : '—'}</strong>
              <small>Returned requests</small>
            </article>
          </section>

          <div className="department-dashboard-columns">
            <section
              className="department-dashboard-panel"
              aria-labelledby="department-process-title"
            >
              <div className="department-dashboard-panel-heading">
                <div>
                  <h2 id="department-process-title">Your process summary</h2>
                  <p>Requests requiring attention</p>
                </div>
              </div>
              <ul className="department-dashboard-process-list">
                <li>
                  <span className="process-dot is-pending" />
                  <span>
                    <strong>{dashboard ? `${approvalCount} request${approvalCount === 1 ? '' : 's'} awaiting department review` : 'Department review count unavailable'}</strong>
                    <small>Review and update the assigned request.</small>
                  </span>
                </li>
                <li>
                  <span className="process-dot is-finance" />
                  <span>
                  <strong>{dashboard ? `${inProgressCount} submitted at another approval stage` : 'Other approval-stage count unavailable'}</strong>
                  <small>These requests are awaiting action elsewhere in the approval route.</small>
                  </span>
                </li>
                {returned.map((request) => (
                  <li key={request.id}>
                    <span className="process-dot is-returned" />
                    <span>
                      <strong>{request.id} returned for updates</strong>
                      <small>{request.title} needs attention.</small>
                    </span>
                  </li>
                ))}
              </ul>
              <button
                className="purchase-button purchase-button-primary department-dashboard-action"
                type="button"
                onClick={onOpenApprovals}
              >
                Open assigned queue
              </button>
            </section>

            <section
              className="department-dashboard-panel"
              aria-labelledby="department-workload-title"
            >
              <div className="department-dashboard-panel-heading">
                <div>
                  <h2 id="department-workload-title">Workload by stage</h2>
                  <p>Requests in the current department</p>
                </div>
              </div>
              <ul className="department-dashboard-workload">
                <li>
                  <span>Review</span>
                  <div>
                    <i
                      style={{
                        width: `${totalRequests ? (departmentReview.length / totalRequests) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <strong>{departmentReview.length}</strong>
                </li>
                <li>
                  <span>Validation</span>
                  <div>
                    <i
                      style={{
                        width: `${totalRequests ? (inProgressCount / totalRequests) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <strong>{inProgressCount}</strong>
                </li>
                <li>
                  <span>Sourcing</span>
                  <div>
                    <i style={{ width: `${totalRequests ? sourcingCount / totalRequests * 100 : 0}%` }} />
                  </div>
                  <strong>{sourcingCount}</strong>
                </li>
                <li>
                  <span>Fulfilment</span>
                  <div>
                    <i style={{ width: `${totalRequests ? fulfilmentCount / totalRequests * 100 : 0}%` }} />
                  </div>
                  <strong>{fulfilmentCount}</strong>
                </li>
              </ul>
              <p className="department-dashboard-footnote">Sourcing counts approved requests; fulfilment counts received, delivered, and disputed requests.</p>
            </section>
          </div>

          <section
            className="department-dashboard-budget"
            aria-labelledby="department-budget-title"
          >
            <div>
              <span className="department-dashboard-section-kicker">BUDGET</span>
              <h2 id="department-budget-title">Department budget</h2>
              <p>Allocation, committed request value, and remaining balance</p>
            </div>
            <div className="department-dashboard-budget-values">
              <span>
                Total<strong>{formatUgx(dashboard?.budget.allocated)}</strong>
              </span>
              <span>
                Committed<strong>{formatUgx(dashboard?.budget.committed)}</strong>
              </span>
              <span>
                Remaining<strong>{formatUgx(dashboard?.budget.remaining)}</strong>
              </span>
            </div>
            <div className="department-dashboard-budget-progress">
              <div>
                <span>Utilization</span>
                <span>{budgetUtilization === null ? 'Unavailable' : `${Math.round(budgetUtilization)}%`}</span>
              </div>
              <i style={{ width: `${budgetUtilization === null ? 0 : Math.min(100, budgetUtilization)}%` }} />
            </div>
            <p role="status">{dashboard?.budget.reason || 'Live allocation and commitment totals for the current financial year.'}</p>
          </section>

          <div className="department-dashboard-columns">
            <section
              className="department-dashboard-panel"
              aria-labelledby="department-activity-title"
            >
              <div className="department-dashboard-panel-heading">
                <div>
                  <h2 id="department-activity-title">Recent activity</h2>
                  <p>Latest recorded updates on department records</p>
                </div>
                <LuActivity size={18} aria-hidden="true" />
              </div>
              {recentActivity.length ? (
                <ul className="department-dashboard-list">
                  {recentActivity.map((activity) => (
                    <li key={activity.id}>
                      <div>
                        <strong>
                          {activity.details || `${activity.action} · ${activity.object_type.split('.').at(-1) || 'record'} ${activity.object_id}`}
                        </strong>
                        <span>{requestDate(activity.created_at)}</span>
                      </div>
                      <span className="dashboard-badge is-finance">{activity.action}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="department-dashboard-state">
                  <strong>No recent audit activity</strong>
                  <span>Recorded department and request changes will appear here.</span>
                </div>
              )}
            </section>
            <section
              className="department-dashboard-panel"
              aria-labelledby="department-followup-title"
            >
              <div className="department-dashboard-panel-heading">
                <div>
                  <h2 id="department-followup-title">Follow-up list</h2>
                  <p>Items that may need your attention</p>
                </div>
              </div>
              {pending.length || returned.length ? (
                <ul className="department-dashboard-followups">
                  {[...returned, ...pending].map((request) => (
                    <li key={request.id}>
                      <span>
                        <strong>{request.title}</strong>
                        <small>
                          REQ-{request.id} · {request.date}
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenRequest(String(request.id))}
                        aria-label={`Open request ${request.id}`}
                      >
                        <LuArrowRight size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="department-dashboard-state">
                  <strong>Nothing to follow up</strong>
                  <span>No pending department actions.</span>
                </div>
              )}
            </section>
          </div>
          <p className="department-dashboard-limitation">
            {dashboard ? `Showing ${requests.length} of ${totalRequests} department requests.` : 'Department overview is loading.'}
          </p>
        </main>
      </div>
    </div>
  );
}
