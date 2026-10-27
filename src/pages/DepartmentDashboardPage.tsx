import { useEffect, useMemo, useState } from 'react';
import { request } from '../api/client.ts';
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
  budget: { department_id: number; managed_by: string; status: string; available: boolean; allocated: string | null; spent: string | null; remaining: string | null; reason: string };
  recent_activity: { id: number; actor_id: number | null; action: string; details: string; object_type: string; object_id: string; created_at: string }[];
};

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
  const [dashboardError, setDashboardError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void request<DepartmentDashboardResponse>('/api/department/dashboard/?limit=10', { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setDashboard(data); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setDashboardError(error instanceof Error ? error.message : 'Department overview could not be loaded.');
      });
    return () => controller.abort();
  }, []);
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
              <p>{dashboard?.department.name ?? 'Department'} department</p>
            </div>
            <button
               className="purchase-button purchase-button-outline"
              type="button"
              onClick={onOpenReports}
            >
              <LuChartColumn size={15} /> View reports
            </button>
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
                    <i style={{ width: '0%' }} />
                  </div>
                  <strong>0</strong>
                </li>
                <li>
                  <span>Fulfilment</span>
                  <div>
                    <i style={{ width: '0%' }} />
                  </div>
                  <strong>0</strong>
                </li>
              </ul>
              <p className="department-dashboard-footnote">{dashboardError ? 'Showing the Department Head preview dataset.' : 'Counts reflect the available department request data.'}</p>
            </section>
          </div>

          <section
            className="department-dashboard-budget"
            aria-labelledby="department-budget-title"
          >
            <div>
              <span className="department-dashboard-section-kicker">BUDGET</span>
              <h2 id="department-budget-title">Department budget</h2>
              <p>Allocation, spend, and remaining balance</p>
            </div>
            <div className="department-dashboard-budget-values">
              <span>
                Total<strong>{dashboard?.budget.allocated ? `UGX ${new Intl.NumberFormat('en-UG').format(Number(dashboard.budget.allocated))}` : '—'}</strong>
              </span>
              <span>
                Used<strong>{dashboard?.budget.spent ? `UGX ${new Intl.NumberFormat('en-UG').format(Number(dashboard.budget.spent))}` : '—'}</strong>
              </span>
              <span>
                Remaining<strong>{dashboard?.budget.remaining ? `UGX ${new Intl.NumberFormat('en-UG').format(Number(dashboard.budget.remaining))}` : '—'}</strong>
              </span>
            </div>
            <div className="department-dashboard-budget-progress">
              <div>
                <span>Utilization</span>
                <span>{dashboard?.budget.allocated && dashboard.budget.spent ? `${Math.round(Number(dashboard.budget.spent) / Number(dashboard.budget.allocated) * 100)}%` : 'Unavailable'}</span>
              </div>
              <i style={{ width: `${dashboard?.budget.allocated && dashboard.budget.spent ? Math.min(100, Number(dashboard.budget.spent) / Number(dashboard.budget.allocated) * 100) : 0}%` }} />
            </div>
            <p role="status">{dashboardError ? 'Preview budget figures · live department budget data can be connected later.' : 'Department budget allocation and utilization.'}</p>
          </section>

          <div className="department-dashboard-columns">
            <section
              className="department-dashboard-panel"
              aria-labelledby="department-activity-title"
            >
              <div className="department-dashboard-panel-heading">
                <div>
                  <h2 id="department-activity-title">Recent activity</h2>
                  <p>Latest updates on department requests</p>
                </div>
                <LuActivity size={18} aria-hidden="true" />
              </div>
              {requests.length ? (
                <ul className="department-dashboard-list">
                  {requests.map((request) => (
                    <li key={request.id}>
                      <div>
                        <strong>
                          REQ-{request.id} · {request.title}
                        </strong>
                        <span>{request.date}</span>
                      </div>
                      <span
                        className={`dashboard-badge ${request.status === 'Returned' || request.status === 'Rejected' ? 'is-returned' : request.status === 'In progress' ? 'is-finance' : 'is-pending'}`}
                      >
                        {request.status}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="department-dashboard-state">
                  <strong>No recent activity</strong>
                  <span>Activity appears here when requests are updated.</span>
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
