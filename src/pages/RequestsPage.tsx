import { useEffect, useMemo, useState } from 'react';
import {
  LuArrowDownRight,
  LuArrowUpRight,
  LuClipboardList,
  LuFileClock,
  LuTruck,
  LuSearch,
  LuTriangleAlert,
} from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/requests/requests.css';

interface RequestsPageProps {
  onViewRequest: (id: number) => void;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function requestCode(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function RequestStatus({ request }: { request: RequisitionRecord }) {
  const statusLabels: Record<string, string> = {
    DRAFT: 'Draft',
    SUBMITTED: 'Under review',
    APPROVED: 'Approved',
    RETURNED: 'Returned',
    REJECTED: 'Rejected',
    DELIVERED: 'Delivered',
    VERIFIED: 'Delivered',
  };
  const statusClass =
    request.status === 'SUBMITTED'
      ? 'under-review'
      : request.status === 'VERIFIED'
        ? 'delivered'
        : request.status.toLowerCase();
  return (
    <span className="request-status-group">
      <span className={`request-status request-status--${statusClass}`}>
        {statusLabels[request.status] ?? request.status_display}
      </span>
      {request.is_emergency && (
        <span className="request-emergency-flag" aria-label="Emergency requisition">
          Emergency
        </span>
      )}
    </span>
  );
}

export function RequestsPage({ onViewRequest }: RequestsPageProps) {
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [requestType, setRequestType] = useState('All categories');
  const [revision, setRevision] = useState(0);
  const [monthWindow] = useState(() => new Date());

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .list(controller.signal)
      .then((records) => {
        if (!controller.signal.aborted) {
          setRequests(records);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load requests.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const refreshRequests = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        setRevision((current) => current + 1);
    };
    window.addEventListener('greenhill:records-changed', refreshRequests);
    return () => window.removeEventListener('greenhill:records-changed', refreshRequests);
  }, []);

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesSearch =
        !query ||
        [item.title, item.department_name, requestCode(item.id), item.request_type_display]
          .join(' ')
          .toLowerCase()
          .includes(query);
      const matchesStatus =
        status === 'All statuses' ||
        (status === 'Draft' && item.status === 'DRAFT') ||
        (status === 'Under review' && item.status === 'SUBMITTED') ||
        (status === 'Approved' && item.status === 'APPROVED') ||
        (status === 'Returned' && item.status === 'RETURNED') ||
        (status === 'Rejected' && item.status === 'REJECTED') ||
        (status === 'Delivered' && ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(item.status));
      const matchesType =
        requestType === 'All categories' || item.request_type_display === requestType;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [requests, requestType, search, status]);

  const submitted = requests.filter((item) =>
    ['SUBMITTED', 'APPROVED', 'RECEIVED'].includes(item.status),
  ).length;
  const drafts = requests.filter((item) => item.status === 'DRAFT').length;
  const delivered = requests.filter((item) =>
    ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(item.status),
  ).length;
  const emergencies = requests.filter((item) => item.is_emergency).length;
  const progressPercent = requests.length ? (submitted / requests.length) * 100 : 0;
  const deliveredEndPercent = requests.length
    ? progressPercent + (delivered / requests.length) * 100
    : 0;
  const monthCounts = useMemo(() => {
    const now = monthWindow;
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      return {
        label: new Intl.DateTimeFormat('en', { month: 'short' }).format(date),
        year: date.getFullYear(),
        month: date.getMonth(),
        count: 0,
      };
    });
    for (const item of requests) {
      const date = new Date(item.created_at);
      const month = months.find(
        (entry) => entry.year === date.getFullYear() && entry.month === date.getMonth(),
      );
      if (month) month.count += 1;
    }
    return months;
  }, [monthWindow, requests]);
  const maximumMonthCount = Math.max(1, ...monthCounts.map((month) => month.count));

  return (
    <section className="requests-page" aria-labelledby="requests-page-title">
      <header className="requests-heading">
        <div>
          <h1 id="requests-page-title">Requests</h1>
          <p>Explore submitted requests, review their status and track progress.</p>
        </div>
        <span className="requests-date-range">
          {requests.length ? `${requests.length} total requests` : 'Request overview'}
        </span>
      </header>

      <section className="requests-filter-panel" aria-label="Filter requests">
        <div className="requests-filter-heading">
          <h2>Filter requests</h2>
          <button
            type="button"
            className="requests-reset"
            onClick={() => {
              setStatus('All statuses');
              setRequestType('All categories');
              setSearch('');
            }}
          >
            Reset filters
          </button>
        </div>
        <label className="requests-search">
          <LuSearch size={16} aria-hidden="true" />
          <span className="sr-only">Search requests</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search request ID, item or department"
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option>All statuses</option>
            <option>Under review</option>
            <option>Approved</option>
            <option>Returned</option>
            <option>Rejected</option>
            <option>Draft</option>
            <option>Delivered</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by category</span>
          <select value={requestType} onChange={(event) => setRequestType(event.target.value)}>
            <option>All categories</option>
            <option>Goods</option>
            <option>Services</option>
          </select>
        </label>
      </section>

      {error && (
        <div className="requests-message requests-message--error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setLoading(true);
              setError('');
              setRevision((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}

      <section className="requests-stat-grid" aria-label="Request summary">
        <article className="requests-stat-card">
          <span>Total requests</span>
          <strong>{loading ? '—' : requests.length}</strong>
          <small>Across all request statuses</small>
          <LuClipboardList aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--progress">
          <span>In progress</span>
          <strong>{loading ? '—' : submitted}</strong>
          <small>Submitted for review</small>
          <LuArrowUpRight aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--draft">
          <span>Drafts</span>
          <strong>{loading ? '—' : drafts}</strong>
          <small>Not yet submitted</small>
          <LuFileClock aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--emergency">
          <span>Emergency</span>
          <strong>{loading ? '—' : emergencies}</strong>
          <small>Flagged for expedited review</small>
          <LuTriangleAlert aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--delivered">
          <span>Delivered</span>
          <strong>{loading ? '—' : delivered}</strong>
          <small>Awaiting or completed verification</small>
          <LuTruck aria-hidden="true" />
        </article>
      </section>

      <section className="requests-insight-grid" aria-label="Request analytics">
        <article className="requests-panel requests-trend-panel">
          <div className="requests-panel-heading">
            <div>
              <h2>Request trend</h2>
              <p>Requests created in the last six months</p>
            </div>
            <span className="requests-chart-key">
              <i /> Requests
            </span>
          </div>
          <div className="requests-trend-chart" role="img" aria-label="Monthly request counts">
            {monthCounts.map((month) => (
              <div className="requests-trend-column" key={`${month.year}-${month.month}`}>
                <strong>{month.count}</strong>
                <div>
                  <span
                    style={{ height: `${Math.max(6, (month.count / maximumMonthCount) * 100)}%` }}
                  />
                </div>
                <small>{month.label}</small>
              </div>
            ))}
          </div>
        </article>
        <article className="requests-panel requests-breakdown-panel">
          <div className="requests-panel-heading">
            <div>
              <h2>Request status</h2>
              <p>Current status of all requests</p>
            </div>
          </div>
          <div className="requests-breakdown">
            <div
              className="requests-donut"
              aria-hidden="true"
              style={{
                background:
                  requests.length === 0
                    ? 'var(--line)'
                    : `conic-gradient(#f0ba39 0 ${progressPercent}%, #2aa4dd ${progressPercent}% ${deliveredEndPercent}%, #49c884 ${deliveredEndPercent}% 100%)`,
              }}
            >
              <div>
                <strong>{requests.length}</strong>
                <small>requests</small>
              </div>
            </div>
            <ul>
              <li>
                <i className="is-progress" />
                <span>In progress</span>
                <strong>{submitted}</strong>
              </li>
              <li>
                <i className="is-delivered" />
                <span>Delivered</span>
                <strong>{delivered}</strong>
              </li>
              <li>
                <i className="is-draft" />
                <span>Drafts</span>
                <strong>{drafts}</strong>
              </li>
            </ul>
          </div>
        </article>
        <article className="requests-panel requests-category-panel">
          <div className="requests-panel-heading">
            <div>
              <h2>Most requested items</h2>
              <p>Items included in submitted requests</p>
            </div>
          </div>
          {(() => {
            const counts = new Map<string, number>();
            requests
              .filter((item) => ['SUBMITTED', 'APPROVED', 'RECEIVED'].includes(item.status))
              .forEach((item) =>
                item.items.forEach((line) => {
                  counts.set(
                    line.catalogue_item_name,
                    (counts.get(line.catalogue_item_name) ?? 0) + line.quantity,
                  );
                }),
              );
            const popular = [...counts.entries()]
              .sort((left, right) => right[1] - left[1])
              .slice(0, 4);
            const max = Math.max(1, ...popular.map(([, count]) => count));
            return popular.length ? (
              <ul className="requests-popular-items">
                {popular.map(([name, count]) => (
                  <li key={name}>
                    <span title={name}>{name}</span>
                    <i>
                      <b style={{ width: `${(count / max) * 100}%` }} />
                    </i>
                    <strong>{count}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="requests-chart-empty">No requested items yet.</p>
            );
          })()}
        </article>
      </section>

      <section
        className="requests-panel requests-table-panel"
        aria-labelledby="requests-list-title"
      >
        <div className="requests-panel-heading">
          <div>
            <h2 id="requests-list-title">Request list</h2>
            <p>{loading ? 'Loading requests…' : `${visibleRequests.length} results`}</p>
          </div>
        </div>
        <div className="requests-table-scroll">
          <table className="requests-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Request</th>
                <th>Department</th>
                <th>Category</th>
                <th>Items</th>
                <th>Updated</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRequests.map((item) => (
                <tr key={item.id}>
                  <td>{requestCode(item.id)}</td>
                  <td>
                    <strong>{item.title}</strong>
                  </td>
                  <td>{item.department_name}</td>
                  <td>{item.request_type_display}</td>
                  <td>{item.items.reduce((total, line) => total + line.quantity, 0)}</td>
                  <td>{formatDate(item.updated_at)}</td>
                  <td>
                    <RequestStatus request={item} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="requests-view-button"
                      onClick={() => onViewRequest(item.id)}
                    >
                      View request <LuArrowDownRight size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && visibleRequests.length === 0 && (
                <tr>
                  <td colSpan={8} className="requests-empty">
                    {error ? 'Requests could not be loaded.' : 'No requests match these filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="requests-footnote">
        Request progress is based on the latest approval stage recorded by the workflow.
      </p>
    </section>
  );
}
