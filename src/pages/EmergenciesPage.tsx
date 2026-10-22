import { useEffect, useMemo, useState } from 'react';
import {
  LuArrowDownRight,
  LuArrowUpRight,
  LuClipboardList,
  LuFileClock,
  LuSearch,
  LuTriangleAlert,
  LuTruck,
} from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/requests/requests.css';

interface EmergenciesPageProps {
  onViewRequest: (id: number) => void;
}

type RequestStatusFilter =
  'All statuses' | 'Drafts' | 'In progress' | 'Delivered' | 'Problem reported';

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(
        date,
      );
}

function requestCode(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function RequestStatus({ request }: { request: RequisitionRecord }) {
  return (
    <span className={`request-status request-status--${request.status.toLowerCase()}`}>
      {request.status === 'DRAFT' ? 'Draft' : request.status_display}
    </span>
  );
}

export function EmergenciesPage({ onViewRequest }: EmergenciesPageProps) {
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [revision, setRevision] = useState(0);
  const [loadedRevision, setLoadedRevision] = useState<number | null>(null);
  const loading = loadedRevision !== revision;
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<RequestStatusFilter>('All statuses');
  const [requestType, setRequestType] = useState('All categories');
  const [monthWindow] = useState(() => new Date());

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .listEmergencies(controller.signal)
      .then((records) => {
        if (!controller.signal.aborted) {
          setRequests(records.filter((record) => record.is_emergency));
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Unable to load emergency requisitions.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedRevision(revision);
      });
    return () => controller.abort();
  }, [revision]);

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesSearch =
        !query ||
        [
          item.title,
          item.department_name,
          requestCode(item.id),
          item.request_type_display,
          item.emergency_justification,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);
      const matchesStatus =
        status === 'All statuses' ||
        (status === 'Drafts' && item.status === 'DRAFT') ||
        (status === 'In progress' && ['SUBMITTED', 'APPROVED', 'RECEIVED'].includes(item.status)) ||
        (status === 'Delivered' && ['DELIVERED', 'VERIFIED'].includes(item.status)) ||
        (status === 'Problem reported' && item.status === 'DISPUTED');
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
    ['DELIVERED', 'VERIFIED'].includes(item.status),
  ).length;
  const disputed = requests.filter((item) => item.status === 'DISPUTED').length;
  const progressPercent = requests.length ? (submitted / requests.length) * 100 : 0;
  const deliveredEndPercent = requests.length
    ? progressPercent + (delivered / requests.length) * 100
    : 0;
  const disputedEndPercent = requests.length
    ? deliveredEndPercent + (disputed / requests.length) * 100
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
    requests.forEach((item) => {
      const date = new Date(item.created_at);
      const month = months.find(
        (entry) => entry.year === date.getFullYear() && entry.month === date.getMonth(),
      );
      if (month) month.count += 1;
    });
    return months;
  }, [monthWindow, requests]);
  const maximumMonthCount = Math.max(1, ...monthCounts.map((month) => month.count));

  const popularItems = useMemo(() => {
    const counts = new Map<string, number>();
    requests.forEach((request) =>
      request.items.forEach((line) => {
        counts.set(
          line.catalogue_item_name,
          (counts.get(line.catalogue_item_name) ?? 0) + line.quantity,
        );
      }),
    );
    return [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 4);
  }, [requests]);
  const maximumItemCount = Math.max(1, ...popularItems.map(([, count]) => count));

  function resetFilters() {
    setStatus('All statuses');
    setRequestType('All categories');
    setSearch('');
  }

  return (
    <section className="requests-page emergencies-page" aria-labelledby="emergencies-page-title">
      <header className="requests-heading">
        <div>
          <h1 id="emergencies-page-title">Emergency requisitions</h1>
          <p>Track urgent requisitions, review their progress and open request details.</p>
        </div>
        <span className="requests-date-range">
          {loading ? 'Loading…' : `${requests.length} total emergency requisitions`}
        </span>
      </header>

      <section className="requests-filter-panel" aria-label="Filter emergency requisitions">
        <div className="requests-filter-heading">
          <h2>Filter emergency requisitions</h2>
          <button type="button" className="requests-reset" onClick={resetFilters}>
            Reset filters
          </button>
        </div>
        <label className="requests-search">
          <LuSearch size={16} aria-hidden="true" />
          <span className="sr-only">Search emergency requisitions</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ID, item, department or reason"
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as RequestStatusFilter)}
          >
            <option>All statuses</option>
            <option>Drafts</option>
            <option>In progress</option>
            <option>Delivered</option>
            <option>Problem reported</option>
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
            onClick={() => setRevision((current) => current + 1)}
          >
            Try again
          </button>
        </div>
      )}

      <section className="requests-stat-grid" aria-label="Emergency requisition summary">
        <article className="requests-stat-card">
          <span>Total emergencies</span>
          <strong>{loading ? '—' : requests.length}</strong>
          <small>All emergency requisition statuses</small>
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
        <article className="requests-stat-card requests-stat-card--delivered">
          <span>Delivered</span>
          <strong>{loading ? '—' : delivered}</strong>
          <small>Awaiting or completed verification</small>
          <LuTruck aria-hidden="true" />
        </article>
        <article className="requests-stat-card requests-stat-card--emergency">
          <span>Problems reported</span>
          <strong>{loading ? '—' : disputed}</strong>
          <small>Delivery needs follow-up</small>
          <LuTriangleAlert aria-hidden="true" />
        </article>
      </section>

      <section className="requests-insight-grid" aria-label="Emergency requisition analytics">
        <article className="requests-panel requests-trend-panel">
          <div className="requests-panel-heading">
            <div>
              <h2>Emergency request trend</h2>
              <p>Emergency requisitions created in the last six months</p>
            </div>
            <span className="requests-chart-key">
              <i /> Emergency requisitions
            </span>
          </div>
          <div
            className="requests-trend-chart"
            role="img"
            aria-label="Monthly emergency requisition counts"
          >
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
              <h2>Emergency status</h2>
              <p>Current status of emergency requisitions</p>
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
                    : `conic-gradient(#f0ba39 0 ${progressPercent}%, #2aa4dd ${progressPercent}% ${deliveredEndPercent}%, #ef6981 ${deliveredEndPercent}% ${disputedEndPercent}%, #49c884 ${disputedEndPercent}% 100%)`,
              }}
            >
              <div>
                <strong>{requests.length}</strong>
                <small>emergencies</small>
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
              <li>
                <i className="is-emergency" />
                <span>Problems reported</span>
                <strong>{disputed}</strong>
              </li>
            </ul>
          </div>
        </article>
        <article className="requests-panel requests-category-panel">
          <div className="requests-panel-heading">
            <div>
              <h2>Most requested items</h2>
              <p>Quantities across emergency requisitions</p>
            </div>
          </div>
          {popularItems.length ? (
            <ul className="requests-popular-items">
              {popularItems.map(([name, count]) => (
                <li key={name}>
                  <span title={name}>{name}</span>
                  <i>
                    <b style={{ width: `${(count / maximumItemCount) * 100}%` }} />
                  </i>
                  <strong>{count}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="requests-chart-empty">No emergency items requested yet.</p>
          )}
        </article>
      </section>

      <section
        className="requests-panel requests-table-panel"
        aria-labelledby="emergency-list-title"
      >
        <div className="requests-panel-heading">
          <div>
            <h2 id="emergency-list-title">Emergency requisition list</h2>
            <p>
              {loading ? 'Loading emergency requisitions…' : `${visibleRequests.length} results`}
            </p>
          </div>
        </div>
        <div className="requests-table-scroll">
          <table className="requests-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Requisition</th>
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
                    <span className="requests-emergency-tag">Emergency</span>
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
                    {error
                      ? 'Emergency requisitions could not be loaded.'
                      : requests.length
                        ? 'No emergency requisitions match these filters.'
                        : 'No emergency requisitions have been created yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="requests-footnote">
        Emergency requisitions are saved and routed for expedited review. They still follow required
        approval controls.
      </p>
    </section>
  );
}
