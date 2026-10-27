import { useEffect, useState } from 'react';
import { LuFileText } from 'react-icons/lu';
import {
  DepartmentHeadSidebar,
  type DepartmentHeadNavPage,
} from '../components/department-head/DepartmentHeadSidebar.tsx';
import { DepartmentHeadRolePreview } from '../components/department-head/DepartmentHeadRolePreview.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/departmentCharts.css';

interface DepartmentHeadApprovalsPageProps {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests: () => void;
  onOpenDashboard: () => void;
  onOpenBudgets?: () => void;
  onOpenReports?: () => void;
  onOpenProfile?: () => void;
  onReviewRequest: (requestId: number) => void;
}

function requestCode(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function itemSummary(request: RequisitionRecord) {
  return request.items.length
    ? request.items
        .map((item) => item.custom_name || item.catalogue_item_name || 'Catalogue item')
        .join(', ')
    : 'No items added';
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function totalValue(request: RequisitionRecord) {
  return request.items.reduce((sum, item) => sum + Number(item.unit_price || 0) * item.quantity, 0);
}

function money(value: number) {
  return new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    maximumFractionDigits: 0,
  }).format(value);
}

export function DepartmentHeadApprovalsPage({
  dark,
  toggleTheme,
  onOpenRequests,
  onOpenDashboard,
  onOpenBudgets,
  onOpenReports,
  onOpenProfile,
  onReviewRequest,
}: DepartmentHeadApprovalsPageProps) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi
      .list(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setRecords(items);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Approvals could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const approvals = records.filter(
    (request) => request.status === 'SUBMITTED' && request.can_review === true,
  );
  const approved = records.filter((request) => request.status === 'APPROVED');
  const rejected = records.filter((request) => request.status === 'REJECTED');
  const pendingValue = approvals.reduce((sum, request) => sum + totalValue(request), 0);
  const statusTotal = approvals.length + approved.length + rejected.length;
  const approvedPercent = statusTotal ? Math.round((approved.length / statusTotal) * 100) : 0;
  const groups = new Map<string, number>();
  approvals.forEach((request) => {
    const stage = request.current_level_name || 'Awaiting review';
    groups.set(stage, (groups.get(stage) ?? 0) + 1);
  });
  const stageCounts = [...groups.entries()].slice(0, 4);

  const handleNavigation = (page: DepartmentHeadNavPage) => {
    if (page === 'overview') onOpenDashboard();
    else if (page === 'requests') onOpenRequests();
    else if (page === 'budgets') onOpenBudgets?.();
    else if (page === 'reports') onOpenReports?.();
    else if (page === 'profile') onOpenProfile?.();
  };

  return (
    <div
      className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}
    >
      <DepartmentHeadSidebar
        activePage="approvals"
        dark={dark}
        toggleTheme={toggleTheme}
        approvalCount={approvals.length}
        onNavigate={handleNavigation}
      />

      <div className="purchase-content">
        <header className="purchase-topbar">
          <label className="purchase-global-search">
            <span className="sr-only">Search workspace</span>
            <input type="search" placeholder="Search by name, request ID, supplier..." />
          </label>
          <DepartmentHeadRolePreview />
          <div
            className="purchase-top-profile"
            onClick={onOpenProfile}
            style={{ cursor: onOpenProfile ? 'pointer' : 'default' }}
          >
            <span className="purchase-avatar">AT</span>
            <span>
              <strong>Angella Tendo</strong>
              <small>Department Head</small>
            </span>
          </div>
        </header>
        <main className="purchase-main department-head-requests">
          <div className="purchase-heading">
            <div>
              <p className="department-head-breadcrumb">Department Head / Approvals</p>
              <h1>Approvals</h1>
              <p>Review submitted requests assigned to your approval authority.</p>
            </div>
          </div>

          <section className="department-charts-grid" aria-label="Approval charts">
            <article className="department-chart-card department-approval-status-chart">
              <h2>Approval Status</h2>
              <div className="department-donut-layout">
                <div
                  className="department-donut"
                  style={
                    {
                      '--approved-share': `${approvedPercent}%`,
                      '--pending-share': `${statusTotal ? (approvals.length / statusTotal) * 100 : 0}%`,
                    } as React.CSSProperties
                  }
                  role="img"
                  aria-label={`${approvals.length} pending, ${approved.length} approved, ${rejected.length} rejected`}
                >
                  <strong>{approvedPercent}%</strong>
                </div>
                <ul className="department-chart-legend">
                  <li>
                    <i className="chart-dot chart-pending" />
                    Pending <b>{approvals.length}</b>
                  </li>
                  <li>
                    <i className="chart-dot chart-approved" />
                    Approved <b>{approved.length}</b>
                  </li>
                  <li>
                    <i className="chart-dot chart-rejected" />
                    Rejected <b>{rejected.length}</b>
                  </li>
                </ul>
              </div>
              <small>{approvals.length} require your action</small>
            </article>

            <article className="department-chart-card department-pending-value-chart">
              <h2>Pending Value</h2>
              <strong className="department-chart-total">{money(pendingValue)}</strong>
              <p>Estimated value awaiting your decision</p>
              <div
                className="department-value-bars"
                role="img"
                aria-label={`Pending value ${money(pendingValue)}`}
              >
                {stageCounts.length ? (
                  stageCounts.map(([stage, count], index) => (
                    <div className="department-value-bar-row" key={stage}>
                      <span>{stage}</span>
                      <i>
                        <b
                          className={`bar-tone-${index + 1}`}
                          style={{ width: `${Math.max(10, (count / approvals.length) * 100)}%` }}
                        />
                      </i>
                      <strong>{count}</strong>
                    </div>
                  ))
                ) : (
                  <div className="department-value-bar-row">
                    <span>Awaiting review</span>
                    <i>
                      <b style={{ width: '0%' }} />
                    </i>
                    <strong>0</strong>
                  </div>
                )}
              </div>
            </article>

            <article className="department-chart-card department-session-chart">
              <h2>Requests by Stage</h2>
              <div
                className="department-stage-chart"
                role="img"
                aria-label={`${approvals.length} requests waiting for review`}
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((segment) => (
                  <i
                    className={
                      segment < Math.round((approvals.length / Math.max(records.length, 1)) * 12)
                        ? 'is-filled'
                        : ''
                    }
                    key={segment}
                  />
                ))}
                <strong>{approvals.length}</strong>
                <small>Pending</small>
              </div>
              <small>{records.length} requests in your department</small>
            </article>
          </section>

          <section className="department-head-records" aria-label="Requests awaiting your approval">
            <div className="department-head-record-header" aria-hidden="true">
              <span>Request / items</span>
              <span>Department</span>
              <span>Approval stage</span>
              <span>Submitted</span>
              <span>Status</span>
              <span>Action</span>
            </div>
            {loading ? (
              <div className="department-head-empty" role="status">
                <strong>Loading approvals…</strong>
              </div>
            ) : error ? (
              <div className="department-head-empty" role="alert">
                <strong>Approvals could not be loaded</strong>
                <p>{error}</p>
              </div>
            ) : approvals.length ? (
              approvals.map((request) => (
                <div className="department-head-record-row" key={request.id}>
                  <div className="department-head-request-name">
                    <strong>{requestCode(request.id)}</strong>
                    <span>
                      {request.title} · {itemSummary(request)}
                    </span>
                  </div>
                  <span>{request.department_name || 'Department not set'}</span>
                  <span>{request.current_level_name || 'Assigned review'}</span>
                  <span>{formatDate(request.submitted_at || request.created_at)}</span>
                  <b className="department-head-status status-awaiting-review">Awaiting review</b>
                  <button
                    className="department-head-row-action"
                    type="button"
                    onClick={() => onReviewRequest(request.id)}
                  >
                    Review request
                  </button>
                </div>
              ))
            ) : (
              <div className="department-head-empty department-head-no-results" role="status">
                <LuFileText size={22} aria-hidden="true" />
                <strong>No requests awaiting your approval</strong>
                <p>
                  Requests appear here when the workflow assigns them to your approval authority.
                </p>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
