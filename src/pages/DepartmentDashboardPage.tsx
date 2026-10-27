import { countPendingApprovals } from '../utils/departmentHeadApprovals.ts';
import { DepartmentHeadRolePreview } from '../components/department-head/DepartmentHeadRolePreview.tsx';
import { LuActivity, LuArrowRight, LuBell, LuChartColumn } from 'react-icons/lu';
import { DepartmentHeadSidebar } from '../components/department-head/DepartmentHeadSidebar.tsx';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/departmentDashboard.css';

type Request = {
  id: string;
  title: string;
  amount: number;
  status:
    'Pending Finance Approval' | 'Awaiting review' | 'Finance validation' | 'Approved' | 'Returned';
  date: string;
};

// Reuse the existing request-list preview records. They are not live API records.
const previewRequests: Request[] = [
  {
    id: 'GHP-2601',
    title: 'Teaching laptops',
    amount: 12500000,
    status: 'Awaiting review',
    date: '12 Mar 2026',
  },
  {
    id: 'GHP-2602',
    title: 'Network switches',
    amount: 8000000,
    status: 'Finance validation',
    date: '11 Mar 2026',
  },
  {
    id: 'GHP-2603',
    title: 'Display monitors',
    amount: 6000000,
    status: 'Returned',
    date: '10 Mar 2026',
  },
  {
    id: 'GHP-2604',
    title: 'Backup power',
    amount: 9000000,
    status: 'Awaiting review',
    date: '10 Mar 2026',
  },
];

export function DepartmentDashboardPage({
  dark,
  toggleTheme,
  onOpenRequests,
  onOpenApprovals,
  onOpenBudgets,
  onOpenReports,
  onOpenProfile,
  onOpenRequest,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests: () => void;
  onOpenApprovals: () => void;
  onOpenBudgets?: () => void;
  onOpenReports: () => void;
  onOpenProfile?: () => void;
  onOpenRequest: (id: string) => void;
}) {
  const pending = previewRequests.filter((request) =>
    ['Awaiting review', 'Finance validation', 'Pending Finance Approval'].includes(request.status),
  );
  const approvalCount = countPendingApprovals(previewRequests);
  const completed = previewRequests.filter((request) => request.status === 'Approved');
  const returned = previewRequests.filter((request) => request.status === 'Returned');
  const financeValidation = previewRequests.filter(
    (request) =>
      request.status === 'Finance validation' || request.status === 'Pending Finance Approval',
  );
  const departmentReview = previewRequests.filter(
    (request) => request.status === 'Awaiting review',
  );

  return (
    <div
      className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}
    >
      <DepartmentHeadSidebar
        activePage="overview"
        dark={dark}
        toggleTheme={toggleTheme}
        approvalCount={approvalCount}
        onNavigate={(page) => {
          if (page === 'approvals') onOpenApprovals();
          else if (page === 'budgets') onOpenBudgets?.();
          else if (page === 'reports') onOpenReports();
          else if (page === 'requests') onOpenRequests();
          else if (page === 'profile') onOpenProfile?.();
          else if (page !== 'overview') onOpenRequests();
        }}
      />

      <div className="purchase-content">
        <header className="purchase-topbar">
          <label className="purchase-global-search">
            <span className="sr-only">Search workspace</span>
            <input type="search" placeholder="Search by name, request ID, supplier..." />
          </label>
          <DepartmentHeadRolePreview />
          <button className="purchase-bell" type="button" aria-label="Notifications">
            <LuBell size={17} />
          </button>
          <div className="purchase-top-profile">
            <span className="purchase-avatar">AT</span>
            <span>
              <strong>Angella Tendo</strong>
              <small>Department Head</small>
            </span>
          </div>
        </header>

        <main className="purchase-main department-head-requests department-dashboard-main">
          <div className="purchase-heading">
            <div>
              <p className="department-head-breadcrumb">Department Head / Overview</p>
              <h1>Overview</h1>
              <p>Information Technology department · March 2026</p>
            </div>
            <button
               className="purchase-button purchase-button-outline"
              type="button"
              onClick={onOpenReports}
            >
              <LuChartColumn size={15} /> View reports
            </button>
          </div>
          <p className="department-dashboard-preview" role="status">
            Preview data · Dashboard records are sample data until a department dashboard API is
            connected.
          </p>

          <section className="department-dashboard-summary" aria-label="Department request summary">
            <article>
              <span>Department requests</span>
              <strong>{previewRequests.length}</strong>
              <small>Requests in this preview</small>
            </article>
            <article>
              <span>Pending decisions</span>
              <strong>{pending.length}</strong>
              <small>Awaiting department or finance action</small>
            </article>
            <article>
              <span>Approved</span>
              <strong>{completed.length}</strong>
              <small>Approved requests</small>
            </article>
            <article>
              <span>Rejected / returned</span>
              <strong>{returned.length}</strong>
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
                    <strong>{departmentReview.length} request awaiting department review</strong>
                    <small>Review and update the assigned request.</small>
                  </span>
                </li>
                <li>
                  <span className="process-dot is-finance" />
                  <span>
                    <strong>{financeValidation.length} in Finance validation</strong>
                    <small>Finance is reviewing submitted requests.</small>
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
                  <p>Requests in the current preview</p>
                </div>
              </div>
              <ul className="department-dashboard-workload">
                <li>
                  <span>Review</span>
                  <div>
                    <i
                      style={{
                        width: `${(departmentReview.length / previewRequests.length) * 100}%`,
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
                        width: `${(financeValidation.length / previewRequests.length) * 100}%`,
                      }}
                    />
                  </div>
                  <strong>{financeValidation.length}</strong>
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
              <p className="department-dashboard-footnote">Counts reflect preview requests only.</p>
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
                Total<strong>—</strong>
              </span>
              <span>
                Used<strong>—</strong>
              </span>
              <span>
                Remaining<strong>—</strong>
              </span>
            </div>
            <div className="department-dashboard-budget-progress">
              <div>
                <span>Utilization</span>
                <span>Unavailable</span>
              </div>
              <i />
            </div>
            <p role="status">
              Budget figures and utilization are unavailable because no department budget API is
              configured.
            </p>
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
              {previewRequests.length ? (
                <ul className="department-dashboard-list">
                  {previewRequests.map((request) => (
                    <li key={request.id}>
                      <div>
                        <strong>
                          {request.id} · {request.title}
                        </strong>
                        <span>{request.date}</span>
                      </div>
                      <span
                        className={`dashboard-badge ${request.status === 'Returned' ? 'is-returned' : request.status === 'Finance validation' ? 'is-finance' : 'is-pending'}`}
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
                          {request.id} · {request.date}
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenRequest(request.id)}
                        aria-label={`Open ${request.id}`}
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
            Live department-scoped request data and Department Head access checks require backend
            support.
          </p>
        </main>
      </div>
    </div>
  );
}
