import { requestCode } from '../utils/recordCodes.ts';
import { useEffect, useMemo, useState } from 'react';
import {
  LuArrowDownRight,
  LuArrowUpRight,
  LuClipboardList,
  LuRotateCcw,
  LuTruck,
  LuSearch,
} from 'react-icons/lu';
import { requisitionsApi, resolveRequesterVisibleStatuses, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/requests/requests.css';

interface RequestsPageProps {
  onViewRequest: (id: number) => void;
  requestTitle?: string;
  financeView?: boolean;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}


function RequestStatus({ request }: { request: RequisitionRecord }) {
  const statusLabels: Record<string, string> = {
    DRAFT: 'Draft',
    SUBMITTED: 'Under review',
    RECEIVED: 'Received by procurement',
    APPROVED: 'Approved',
    RETURNED: 'Returned',
    RETURNED_FOR_REVISION: 'Returned for revision',
    REJECTED: 'Rejected',
    DELIVERED: 'Delivered',
    VERIFIED: 'Delivered',
    DISPUTED: 'Delivery issue reported',
  };
  const statusClass = ['SUBMITTED', 'RECEIVED'].includes(request.status)
    ? 'under-review'
    : ['RETURNED', 'RETURNED_FOR_REVISION'].includes(request.status)
      ? 'returned'
      : ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(request.status)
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

const currency = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });

function requestAmount(request: RequisitionRecord): number | null {
  if (request.estimated_total != null) {
    const estimated = Number(request.estimated_total);
    return Number.isFinite(estimated) ? estimated : null;
  }
  if (!request.items.length || request.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const amounts = request.items.map((item) => Number(item.unit_price) * item.quantity);
  return amounts.every(Number.isFinite) ? amounts.reduce((sum, amount) => sum + amount, 0) : null;
}

export function RequestsPage({ onViewRequest, requestTitle = 'Requests', financeView = false }: RequestsPageProps) {
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [requestType, setRequestType] = useState('All categories');
  const [department, setDepartment] = useState('All Departments');
  const [revision, setRevision] = useState(0);
  const [monthWindow] = useState(() => new Date());

  useEffect(() => {
    const controller = new AbortController();
    (financeView ? requisitionsApi.listAll(controller.signal) : requisitionsApi.list(controller.signal))
      .then(async (records) => {
        if (!controller.signal.aborted) {
          setRequests(financeView ? records : await resolveRequesterVisibleStatuses(records, controller.signal));
          if (controller.signal.aborted) return;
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
  }, [financeView, revision]);

  useEffect(() => {
    const refreshRequests = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        setRevision((current) => current + 1);
    };
    const refresh = () => setRevision((current) => current + 1);
    const refreshWhenVisible = () => { if (!document.hidden) refresh(); };
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
    window.addEventListener('greenhill:records-changed', refreshRequests);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('greenhill:records-changed', refreshRequests);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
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
        (status === 'Under review' && ['SUBMITTED', 'RECEIVED'].includes(item.status)) ||
        (status === 'Approved' && item.status === 'APPROVED') ||
        (status === 'Returned' && ['RETURNED', 'RETURNED_FOR_REVISION'].includes(item.status)) ||
        (status === 'Rejected' && item.status === 'REJECTED') ||
        (status === 'Delivered' && ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(item.status));
      const matchesType =
        requestType === 'All categories' || item.request_type_display === requestType;
      const matchesDepartment = department === 'All Departments' || item.department_name === department;
      return matchesSearch && matchesStatus && matchesType && matchesDepartment;
    });
  }, [requests, requestType, search, status, department]);

  const departments = [...new Set(requests.map((item) => item.department_name).filter(Boolean))].sort();
  const pendingCount = requests.filter((item) => ['SUBMITTED', 'RECEIVED'].includes(item.status)).length;
  const approvedCount = requests.filter((item) => item.status === 'APPROVED').length;
  const declinedCount = requests.filter((item) => item.status === 'REJECTED').length;

  const inProgress = requests.filter((item) => ![
    'DRAFT', 'RETURNED', 'RETURNED_FOR_REVISION', 'REJECTED', 'DELIVERED', 'VERIFIED', 'DISPUTED',
  ].includes(item.status)).length;
  const drafts = requests.filter((item) => item.status === 'DRAFT').length;
  const returned = requests.filter((item) => ['RETURNED', 'RETURNED_FOR_REVISION'].includes(item.status)).length;
  const rejected = requests.filter((item) => item.status === 'REJECTED').length;
  const returnedOrRejected = returned + rejected;
  const delivered = requests.filter((item) =>
    ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(item.status),
  ).length;
  const statusSlices = [
    { count: inProgress, color: '#f0ba39' },
    { count: returned, color: '#ec9c3d' },
    { count: rejected, color: '#ef6981' },
    { count: delivered, color: '#2aa4dd' },
    { count: drafts, color: '#9ba6b9' },
  ];
  let statusOffset = 0;
  const statusGradient = requests.length
    ? `conic-gradient(${statusSlices.map(({ count, color }) => {
      const start = statusOffset;
      statusOffset += (count / requests.length) * 100;
      return `${color} ${start}% ${statusOffset}%`;
    }).join(', ')})`
    : 'var(--line)';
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
      {!financeView && <header className="requests-heading">
        <div>
          <h1 id="requests-page-title">{requestTitle}</h1>
          <p>Explore submitted requests, review their status and track progress.</p>
        </div>
        <span className="requests-date-range">
          {requests.length ? `${requests.length} total requests` : 'Request overview'}
        </span>
      </header>}

      {financeView ? <section className="requests-finance-filters" aria-label="Filter requests">
        <div className="requests-finance-tabs" role="tablist" aria-label="Request status">
          {[['All', 'All statuses', requests.length], ['Pending', 'Under review', pendingCount], ['Approved', 'Approved', approvedCount], ['Declined', 'Rejected', declinedCount]].map(([label, value, count]) => <button type="button" key={label} className={status === value ? 'is-active' : ''} onClick={() => setStatus(String(value))}>{label} ({count})</button>)}
        </div>
        <label className="requests-search"><LuSearch size={16} aria-hidden="true" /><span className="sr-only">Search requisitions</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requisitions…" /></label>
        <label className="requests-finance-department"><span className="sr-only">Filter by department</span><select value={department} onChange={(event) => setDepartment(event.target.value)}><option>All Departments</option>{departments.map((name) => <option key={name}>{name}</option>)}</select></label>
      </section> : <section className="requests-filter-panel" aria-label="Filter requests">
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
      </section>}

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

      {!financeView && <section className="requests-stat-grid" aria-label="Request summary">
        <article className="requests-stat-card">
          <span>Total requests</span>
          <strong>{loading ? '—' : requests.length}</strong>
          <small>{financeView ? 'Requests accessible to Finance' : 'Your requests across all statuses'}</small>
          <LuClipboardList aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--progress">
          <span>In progress</span>
          <strong>{loading ? '-' : inProgress}</strong>
          <small>Moving through approval and fulfilment</small>
          <LuArrowUpRight aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--delivered">
          <span>Delivered</span>
          <strong>{loading ? '—' : delivered}</strong>
          <small>Delivered or awaiting verification</small>
          <LuTruck aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--returned">
          <span>Returned / rejected</span>
          <strong>{loading ? '-' : returnedOrRejected}</strong>
          <small>Returned for changes or rejected</small>
          <LuRotateCcw aria-hidden="true" />
        </article>
      </section>}

      {!financeView && <section className="requests-insight-grid" aria-label="Request analytics">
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
                background: statusGradient,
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
                <strong>{inProgress}</strong>
              </li>
              <li>
                <i className="is-delivered" />
                <span>Delivered</span>
                <strong>{delivered}</strong>
              </li>
              <li><i className="is-returned" /><span>Returned</span><strong>{returned}</strong></li>
              <li><i className="is-rejected" /><span>Rejected</span><strong>{rejected}</strong></li>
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
      </section>}

      <section
        className="requests-panel requests-table-panel"
        aria-labelledby="requests-list-title"
      >
        <div className="requests-panel-heading">
          <div>
            <h2 id="requests-list-title">Request list</h2>
            {!financeView && <p>{loading ? 'Loading requests…' : `${visibleRequests.length} results`}</p>}
          </div>
        </div>
        <div className="requests-table-scroll">
          <table className="requests-table">
            <thead>
              <tr>
                {financeView && <th><input type="checkbox" aria-label="Select all requests" /></th>}
                <th>{financeView ? 'Requisition #' : 'Request ID'}</th>
                <th>{financeView ? 'Title / Description' : 'Request'}</th>
                {!financeView && <><th>Department</th><th>Category</th><th>Items</th></>}
                {financeView && <><th>Estimated Cost</th><th>Department</th></>}
                <th>{financeView ? 'Status' : 'Updated'}</th>
                {financeView && <th>Date</th>}
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRequests.map((item) => (
                <tr key={item.id}>
                  {financeView && <td><input type="checkbox" aria-label={`Select ${requestCode(item.id)}`} /></td>}
                  <td>{requestCode(item.id)}</td>
                  <td>
                    <strong>{item.title}</strong>
                  </td>
                  {!financeView && <><td>{item.department_name}</td><td>{item.request_type_display}</td><td>{item.items.reduce((total, line) => total + line.quantity, 0)}</td></>}
                  {financeView && <><td>{requestAmount(item) == null ? 'Pricing incomplete' : currency.format(requestAmount(item)!)}</td><td>{item.department_name}</td></>}
                  {!financeView && <td>{formatDate(item.updated_at)}</td>}
                  <td>
                    <RequestStatus request={item} />
                    {financeView && item.current_level_name && <small className="block text-muted">Stage: {item.current_level_name}</small>}
                  </td>
                  {financeView && <td>{formatDate(item.created_at)}</td>}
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
                  <td colSpan={financeView ? 7 : 8} className="requests-empty">
                    {error ? 'Requests could not be loaded.' : 'No requests match these filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {!financeView && <p className="requests-footnote">
        Request progress is based on the latest approval stage recorded by the workflow.
      </p>}
    </section>
  );
}
