import { DepartmentHeadSidebar } from '../components/department-head/DepartmentHeadSidebar.tsx';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { DepartmentHeadRolePreview } from '../components/department-head/DepartmentHeadRolePreview.tsx';
import {
  LuArrowLeft,
  LuCheck,
  LuClipboardList,
  LuFileText,
  LuRefreshCw,
  LuSend,
} from 'react-icons/lu';
import {
  delegationUsers,
  loadDelegations,
  saveDelegations,
  type DelegatedSpecificationRequest,
} from '../utils/delegationStore.ts';
import '../styles/department-head/createPurchaseRequest.css';

type LoadStatus = 'loading' | 'empty' | 'error' | 'success';
const delegateUserKey = 'greenhill.current-technical-delegate';

function formatTotal(value: number) {
  return new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    maximumFractionDigits: 0,
  }).format(value);
}

export function DelegateSpecificationsPage({
  dark,
  toggleTheme,
  onNavigate,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: string) => void;
}) {
  const [delegate, setDelegate] = useState(() => {
    try {
      return window.localStorage.getItem(delegateUserKey) || delegationUsers[0];
    } catch {
      return delegationUsers[0];
    }
  });
  const [requests, setRequests] = useState<DelegatedSpecificationRequest[]>([]);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [selectedId, setSelectedId] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  function reloadRequests() {
    setLoadStatus('loading');
    window.setTimeout(() => {
      try {
        const assigned = loadDelegations().filter((request) => request.delegate === delegate);
        setRequests(assigned);
        setLoadStatus(assigned.length ? 'success' : 'empty');
        setSelectedId((current) =>
          assigned.some((request) => request.id === current) ? current : '',
        );
        setNotice('');
      } catch {
        setRequests([]);
        setLoadStatus('error');
        setNotice(
          'Delegated requests could not be loaded from this browser. Check the saved data and try again.',
        );
      }
    }, 120);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const assigned = loadDelegations().filter((request) => request.delegate === delegate);
        setRequests(assigned);
        setLoadStatus(assigned.length ? 'success' : 'empty');
        setSelectedId('');
        setNotice('');
      } catch {
        setRequests([]);
        setLoadStatus('error');
        setNotice(
          'Delegated requests could not be loaded from this browser. Check the saved data and try again.',
        );
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [delegate]);

  const selected = requests.find((request) => request.id === selectedId);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter(
      (request) =>
        !query ||
        [request.requestTitle, request.department, request.id, request.itemDescription].some(
          (value) => value.toLowerCase().includes(query),
        ),
    );
  }, [requests, search]);

  function changeDelegate(value: string) {
    setDelegate(value);
    setSelectedId('');
    setSpecifications('');
    try {
      window.localStorage.setItem(delegateUserKey, value);
    } catch {
      /* This selector remains usable for this session. */
    }
  }

  function openRequest(request: DelegatedSpecificationRequest) {
    setSelectedId(request.id);
    setSpecifications(request.specifications || '');
    setNotice('');
  }

  function submitSpecifications(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !specifications.trim()) {
      setNotice('Technical specifications are required before returning this request.');
      return;
    }
    setSaving(true);
    try {
      const allRequests = loadDelegations();
      const updated = allRequests.map((request) =>
        request.id === selected.id
          ? {
              ...request,
              specifications: specifications.trim(),
              status: 'Completed' as const,
              completedAt: new Date().toISOString(),
            }
          : request,
      );
      saveDelegations(updated);

      const savedDraft = window.localStorage.getItem('greenhill.create-purchase-request.draft');
      if (savedDraft) {
        try {
          const draft = JSON.parse(savedDraft) as Record<string, unknown>;
          if (draft.delegationId === selected.id) {
            window.localStorage.setItem(
              'greenhill.create-purchase-request.draft',
              JSON.stringify({ ...draft, delegateStatus: 'Completed' }),
            );
          }
        } catch {
          /* Updating the saved form status is optional; delegation completion is already stored. */
        }
      }
      try {
        const nonCatalogueRequests = JSON.parse(
          window.localStorage.getItem('greenhill.non-catalogue-requests') || '[]',
        ) as unknown;
        if (Array.isArray(nonCatalogueRequests)) {
          window.localStorage.setItem(
            'greenhill.non-catalogue-requests',
            JSON.stringify(
              nonCatalogueRequests.map((request) => {
                if (
                  !request ||
                  typeof request !== 'object' ||
                  !('delegationId' in request) ||
                  request.delegationId !== selected.id
                )
                  return request;
                return { ...request, delegateStatus: 'Completed' };
              }),
            ),
          );
        }
      } catch {
        /* The completed delegation record remains the source of truth. */
      }

      const assigned = updated.filter((request) => request.delegate === delegate);
      setRequests(assigned);
      setLoadStatus('success');
      setSelectedId('');
      setSpecifications('');
      setNotice('Technical specifications returned. The delegation is now marked Completed.');
    } catch {
      setNotice('The specifications could not be saved in this browser. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}
    >
      <DepartmentHeadSidebar
        activePage="requests"
        dark={dark}
        toggleTheme={toggleTheme}
        onNavigate={(page) => {
          if (page === 'overview') onNavigate('Dashboard');
          else if (page === 'approvals') onNavigate('Approvals');
          else if (page === 'requests') onNavigate('Purchase Requests');
          else if (page === 'reports') onNavigate('Reports');
          else if (page === 'profile') onNavigate('Profile');
          else if (page === 'help') onNavigate('Help & Support');
          else
            onNavigate(
              page === 'purchase-orders'
                ? 'Purchase Orders'
                : page === 'budgets'
                  ? 'Budgets'
                  : 'Purchase Requests',
            );
        }}
      />

      <div className="purchase-content">
        <header className="purchase-topbar">
          <label className="purchase-global-search">
            <span className="sr-only">Search delegated requests</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search assigned requests..."
            />
          </label>
          <DepartmentHeadRolePreview />
          <label className="delegate-identity-select">
            <span>View as</span>
            <select value={delegate} onChange={(event) => changeDelegate(event.target.value)}>
              {delegationUsers.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </label>
        </header>

        <main className="purchase-main delegate-main">
          <div className="purchase-heading">
            <div>
              <button
                className="purchase-back-link"
                type="button"
                onClick={() => onNavigate('Purchase Requests')}
              >
                <LuArrowLeft size={14} /> Back to Purchase Requests
              </button>
              <h1>Delegated technical specifications</h1>
              <p>
                Review requests assigned to you and return the required technical specifications.
              </p>
            </div>
          </div>

          {notice && (
            <p
              className={`purchase-notice ${notice.startsWith('Technical') ? 'success' : 'error'}`}
              role={notice.startsWith('Technical') ? 'status' : 'alert'}
            >
              {notice}
            </p>
          )}

          {loadStatus === 'loading' && (
            <section className="purchase-card delegate-state" role="status">
              <span className="delegate-loading-indicator" />
              <strong>Loading assigned requests</strong>
              <p>Please wait while we check your delegated requests.</p>
            </section>
          )}
          {loadStatus === 'error' && (
            <section className="purchase-card delegate-state" role="alert">
              <LuRefreshCw size={23} />
              <strong>Could not load delegated requests</strong>
              <p>{notice}</p>
              <button
                className="purchase-button purchase-button-outline"
                type="button"
                onClick={reloadRequests}
              >
                Try again
              </button>
            </section>
          )}
          {loadStatus === 'empty' && (
            <section className="purchase-card delegate-state">
              <LuClipboardList size={26} />
              <strong>No requests assigned</strong>
              <p>Requests delegated to you will appear here.</p>
            </section>
          )}

          {loadStatus === 'success' && (
            <div className="delegate-workspace-grid">
              <section className="purchase-card delegate-request-list">
                <div className="purchase-card-heading">
                  <h2>Requests assigned to you</h2>
                  <p>
                    {filtered.length} {filtered.length === 1 ? 'request' : 'requests'}
                  </p>
                </div>
                <div className="purchase-card-body">
                  {filtered.length ? (
                    filtered.map((request) => (
                      <article
                        className={`delegate-request-card${selectedId === request.id ? ' is-selected' : ''}`}
                        key={request.id}
                      >
                        <div className="delegate-request-card-heading">
                          <span>{request.id}</span>
                          <b
                            className={`delegate-status${request.status === 'Completed' ? ' is-complete' : ''}`}
                          >
                            {request.status}
                          </b>
                        </div>
                        <strong>{request.requestTitle || 'Untitled request'}</strong>
                        <p>
                          {request.itemDescription || 'Item description pending'} ·{' '}
                          {request.department || 'Department not specified'}
                        </p>
                        <button type="button" onClick={() => openRequest(request)}>
                          {request.status === 'Completed'
                            ? 'View specifications'
                            : 'Review request'}{' '}
                          <span aria-hidden="true">→</span>
                        </button>
                      </article>
                    ))
                  ) : (
                    <p className="delegate-no-match" role="status">
                      No delegated requests match “{search}”.
                    </p>
                  )}
                </div>
              </section>

              <section
                className="purchase-card delegate-detail-card"
                aria-label="Delegated request details"
              >
                {selected ? (
                  <>
                    <div className="purchase-card-heading">
                      <h2>{selected.requestTitle || 'Untitled request'}</h2>
                      <p>
                        {selected.id} · {selected.department || 'Department not specified'}
                      </p>
                    </div>
                    <div className="purchase-card-body">
                      <dl className="delegate-request-summary">
                        <div>
                          <dt>Requested item</dt>
                          <dd>{selected.itemDescription || 'Item description pending'}</dd>
                        </div>
                        <div>
                          <dt>Quantity</dt>
                          <dd>{selected.quantity || '—'}</dd>
                        </div>
                        <div>
                          <dt>Estimated total</dt>
                          <dd>{formatTotal(selected.estimatedTotal)}</dd>
                        </div>
                        <div>
                          <dt>Status</dt>
                          <dd>
                            <span
                              className={`delegate-status${selected.status === 'Completed' ? ' is-complete' : ''}`}
                            >
                              {selected.status}
                            </span>
                          </dd>
                        </div>
                      </dl>
                      {selected.note && (
                        <div className="delegate-requester-note">
                          <strong>Note from requester</strong>
                          <p>{selected.note}</p>
                        </div>
                      )}
                      {selected.status === 'Awaiting specifications' ? (
                        <form
                          className="delegate-specifications-form"
                          onSubmit={submitSpecifications}
                        >
                          <label htmlFor="technical-specifications">
                            Technical specifications <b>*</b>
                            <textarea
                              id="technical-specifications"
                              value={specifications}
                              onChange={(event) => setSpecifications(event.target.value)}
                              rows={6}
                              placeholder="Enter the technical specifications required for sourcing this item or service..."
                              required
                            />
                          </label>
                          <small>
                            Specifications are required before you can return this request.
                          </small>
                          <button
                            className="purchase-button purchase-button-primary"
                            type="submit"
                            disabled={saving || !specifications.trim()}
                          >
                            <LuSend size={14} />
                            {saving ? 'Returning…' : 'Return specifications'}
                          </button>
                        </form>
                      ) : (
                        <div className="delegate-completed-specifications">
                          <div>
                            <LuCheck size={16} />
                            <strong>Specifications completed</strong>
                          </div>
                          <p>{selected.specifications}</p>
                          <small>
                            {selected.completedAt
                              ? `Completed ${new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(selected.completedAt))}`
                              : 'Completed'}
                          </small>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="delegate-detail-empty">
                    <LuFileText size={26} />
                    <strong>Select a delegated request</strong>
                    <p>
                      Choose a request from the list to review the assignment and add technical
                      specifications.
                    </p>
                  </div>
                )}
              </section>
            </div>
          )}

          <footer className="purchase-footer">
            <span>Greenhill Schools</span>
            <span>Procurement Management System</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
