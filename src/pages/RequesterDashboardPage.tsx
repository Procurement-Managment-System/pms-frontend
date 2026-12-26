import { useDashboardGreeting } from '../hooks/useDashboardGreeting.ts';
import { DashboardFeedback } from '../components/admin-dashboard/DashboardFeedback.tsx';
import { DashboardEmptyState } from '../components/admin-dashboard/DashboardEmptyState.tsx';
import type { Navigate } from '../types';
import {
  DashboardButton,
  DashboardMetricCard,
  DashboardPanel,
  DashboardTable,
} from '../components/dashboard/index.ts';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  LuArrowRight,
  LuArrowUpRight,
  LuClock3,
  LuCircleCheck,
  LuFilePlus2,
  LuTriangleAlert,
} from 'react-icons/lu';
import {
  requisitionsApi,
  resolveRequesterVisibleStatuses,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { SearchInput } from '../design-system/ui/index.ts';

function subscribeToHeaderSearch(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}
const getHeaderSearch = () => document.getElementById('requester-header-search');
const getServerHeaderSearch = () => null;
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';

const returnedStatuses = new Set(['RETURNED', 'RETURNED_FOR_REVISION']);

function useRequesterDashboardData() {
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [revision, setRevision] = useState(0);
  const [loadedRevision, setLoadedRevision] = useState<number | null>(null);
  const loading = loadedRevision !== revision;
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .listMine(controller.signal)
      .then(async (records) => {
        const visibleRecords = await resolveRequesterVisibleStatuses(records, controller.signal);
        if (!controller.signal.aborted) {
          setRequests(visibleRecords);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load requests.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedRevision(revision);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const refresh = () => setRevision((current) => current + 1);
    const refreshForChangedRequests = (event: Event) => {
      if ((event as CustomEvent<{ path?: string }>).detail?.path === '/api/requisitions/')
        refresh();
    };
    window.addEventListener('greenhill:records-changed', refreshForChangedRequests);
    return () => {
      window.removeEventListener('greenhill:records-changed', refreshForChangedRequests);
    };
  }, []);

  return {
    requests,
    loading,
    error,
    retry: () => setRevision((value) => value + 1),
  };
}

export function RequesterDashboardPage({
  navigate,
  onViewRequest,
  profileName,
}: {
  navigate: Navigate;
  onViewRequest?: (id: number) => void;
  profileName?: string;
}) {
  const greeting = useDashboardGreeting(profileName);
  const [query, setQuery] = useState('');
  const searchHost = useSyncExternalStore(
    subscribeToHeaderSearch,
    getHeaderSearch,
    getServerHeaderSearch,
  );
  const { requests, loading, error, retry } = useRequesterDashboardData();
  const attentionRequests = requests
    .filter((request) => returnedStatuses.has(request.status) || request.status === 'DRAFT')
    .sort(
      (a, b) =>
        Number(returnedStatuses.has(b.status)) - Number(returnedStatuses.has(a.status)) ||
        Date.parse(b.updated_at || b.created_at) - Date.parse(a.updated_at || a.created_at),
    );
  const submittedRequests = requests
    .filter((request) => request.status !== 'DRAFT')
    .sort(
      (a, b) =>
        Date.parse(b.submitted_at || b.created_at) - Date.parse(a.submitted_at || a.created_at),
    );
  const visibleRequests = submittedRequests
    .filter((request) => {
      const text =
        `${request.title || ''} ${request.id} ${request.category || ''}`.toLocaleLowerCase();
      return text.includes(query.trim().toLocaleLowerCase());
    })
    .sort(
      (a, b) =>
        Date.parse(b.submitted_at || b.created_at) - Date.parse(a.submitted_at || a.created_at),
    );
  const searchControl = (
    <SearchInput
      className="requester-search requester-top-search"
      aria-label="Search requests"
      value={query}
      onValueChange={setQuery}
      placeholder="Search your requests…"
    />
  );
  const viewRequest = (id: number) => (onViewRequest ? onViewRequest(id) : navigate('Requests'));

  const metrics: {
    label: string;
    value: number;
    icon: typeof LuFilePlus2;
    tone: 'brand' | 'success' | 'warning' | 'danger';
  }[] = [
    { label: 'Total requests', value: submittedRequests.length, icon: LuFilePlus2, tone: 'brand' },
    {
      label: 'In review',
      value: submittedRequests.filter((request) => request.status === 'SUBMITTED').length,
      icon: LuClock3,
      tone: 'success',
    },
    {
      label: 'Approved',
      value: submittedRequests.filter((request) => request.status === 'APPROVED').length,
      icon: LuCircleCheck,
      tone: 'warning',
    },
    {
      label: 'Needs your attention',
      value: attentionRequests.length,
      icon: LuTriangleAlert,
      tone: 'danger',
    },
  ];

  return (
    <section className="requester-dashboard" aria-label="Requester dashboard">
      {searchHost ? (
        createPortal(searchControl, searchHost)
      ) : (
        <div className="requester-utility-row">{searchControl}</div>
      )}
      <header className="requester-dashboard-header">
        <div>
          <h1>{greeting}</h1>
        </div>
      </header>

      {error && <DashboardFeedback message={error} onRetry={retry} />}

      <section className="requester-metrics" aria-label="Request summary">
        {metrics.map(({ label, value, icon, tone }, index) => (
          <DashboardMetricCard
            key={label}
            label={label}
            value={loading || error ? '—' : value.toLocaleString()}
            icon={icon}
            tone={tone}
            detail={index === 0 ? 'submitted' : index === 3 ? 'drafts & corrections' : undefined}
          />
        ))}
      </section>

      <div className="requester-primary-grid">
        <DashboardPanel
          title="Your requests"
          action={
            <DashboardButton variant="quiet" onClick={() => navigate('Requests')}>
              View all <LuArrowUpRight size={15} aria-hidden="true" />
            </DashboardButton>
          }
          className="requester-list-panel"
        >
          {loading ? (
            <LoadingRows />
          ) : visibleRequests.length ? (
            <div>
              <DashboardTable
                className="requester-table"
                headers={['Request', 'Submitted', 'Status', 'Action']}
              >
                {visibleRequests.slice(0, 4).map((request) => (
                  <tr key={request.id}>
                    <td>
                      <button
                        className="requester-row-link"
                        type="button"
                        onClick={() => viewRequest(request.id)}
                      >
                        <strong>{request.title || 'Untitled request'}</strong>
                        <span>
                          RQ-{request.id}
                          {request.items.length
                            ? ` · ${request.items.length} ${request.items.length === 1 ? 'item' : 'items'}`
                            : ''}
                        </span>
                      </button>
                    </td>
                    <td>{formatRequesterDate(request.submitted_at || request.created_at)}</td>
                    <td>
                      <StatusBadge status={requisitionStatus(request.status)} />
                    </td>
                    <td>
                      <button
                        className="requester-open-link"
                        type="button"
                        aria-label={`Open ${request.title || 'request'}`}
                        onClick={() => viewRequest(request.id)}
                      >
                        <LuArrowUpRight size={17} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </DashboardTable>
            </div>
          ) : (
            <EmptyRequestState
              text={
                query ? 'No requests match this search.' : 'You have no submitted requests yet.'
              }
            />
          )}
        </DashboardPanel>

        <div className="requester-side-panels">
          <DashboardPanel
            title="Action needed"
            action={
              <span className="requester-attention-count">
                {loading || error ? '—' : attentionRequests.length}
              </span>
            }
            className="requester-attention-panel"
          >
            {loading ? (
              <LoadingRows />
            ) : attentionRequests.length ? (
              <ul className="requester-attention-list">
                {attentionRequests.slice(0, 1).map((request) => {
                  const isDraft = request.status === 'DRAFT';
                  return (
                    <li key={request.id}>
                      <button
                        type="button"
                        onClick={() => (isDraft ? navigate('My Drafts') : viewRequest(request.id))}
                      >
                        <span
                          className={`requester-attention-icon ${isDraft ? 'is-draft' : 'is-returned'}`}
                          aria-hidden="true"
                        >
                          {isDraft ? <LuClock3 size={17} /> : <LuTriangleAlert size={17} />}
                        </span>
                        <span className="requester-attention-text">
                          <strong>{request.title || 'Untitled request'}</strong>
                          <span>
                            {isDraft
                              ? 'Draft · finish your request'
                              : 'Returned · correction needed'}
                          </span>
                        </span>
                        <LuArrowRight size={16} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyRequestState text="You're all caught up. No drafts or returned requests need action." />
            )}
          </DashboardPanel>
        </div>
      </div>
    </section>
  );
}

function formatRequesterDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Kampala',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date)
    : '—';
}
function LoadingRows() {
  return <DashboardEmptyState text="Loading requests…" loading />;
}

function EmptyRequestState({ text }: { text: string }) {
  return <DashboardEmptyState text={text} />;
}
