import { DashboardFeedback } from '../components/admin-dashboard/DashboardFeedback.tsx';
import { DashboardEmptyState } from '../components/admin-dashboard/DashboardEmptyState.tsx';
import type { Navigate } from '../types';
import {
  DashboardButton,
  DashboardMetricCard,
  DashboardPanel,
  DashboardTable,
} from '../components/dashboard/index.ts';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import {
  LuArrowRight,
  LuArrowUpRight,
  LuClock3,
  LuCircleCheck,
  LuFilePlus2,
  LuSearch,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';
import {
  requisitionsApi,
  resolveRequesterVisibleStatuses,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';

const dashboardDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Kampala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const returnedStatuses = new Set(['RETURNED', 'RETURNED_FOR_REVISION']);

type DashboardCatalogueItem = { id: number; name: string; category: string };
type DashboardCategory = { id: string; name: string; status: string };

function aggregateRequesterPeriod(
  requests: RequisitionRecord[],
  catalogueItems: DashboardCatalogueItem[],
  registeredCategories: DashboardCategory[],
  startDate: string,
  endDate: string,
) {
  const inPeriod = requests.filter((request) => {
    if (request.status === 'DRAFT') return false;
    const date = dashboardDateKey(request.submitted_at || request.created_at);
    return date >= startDate && date <= endDate;
  });
  const months = periodMonths(startDate, endDate);
  const monthlyRequestCounts = new Map<string, number>();
  const itemGroups = new Map<
    string,
    {
      name: string;
      category: string;
      quantity: number;
      requests: number;
      requestIds: Set<number>;
    }
  >();
  const catalogueById = new Map(catalogueItems.map((item) => [String(item.id), item]));
  const knownCategoryNames = new Map<string, string>();
  registeredCategories
    .filter((category) => category.status.trim().toLowerCase() === 'active')
    .forEach(({ name }) => knownCategoryNames.set(name.trim().toLocaleLowerCase(), name.trim()));
  catalogueItems.forEach(({ category }) => {
    const name = category.trim();
    if (name)
      knownCategoryNames.set(
        name.toLocaleLowerCase(),
        knownCategoryNames.get(name.toLocaleLowerCase()) || name,
      );
  });
  const categoryCounts = new Map([...knownCategoryNames.values()].map((name) => [name, 0]));

  for (const request of inPeriod) {
    const date = dashboardDateKey(request.submitted_at || request.created_at);
    const month = date.slice(0, 7);
    monthlyRequestCounts.set(month, (monthlyRequestCounts.get(month) ?? 0) + 1);
    const requestCategories = new Set<string>();

    for (const item of request.items) {
      const catalogueItem = item.catalogue_item
        ? catalogueById.get(String(item.catalogue_item))
        : undefined;
      const name = item.catalogue_item_name || item.custom_name || 'Custom item';
      const rawCategory =
        catalogueItem?.category?.trim() || request.category?.trim() || 'Uncategorized';
      const categoryKey = rawCategory.toLocaleLowerCase();
      const category = knownCategoryNames.get(categoryKey) || rawCategory;
      const itemKey = item.catalogue_item
        ? `catalogue:${item.catalogue_item}`
        : `custom:${name.trim().toLocaleLowerCase()}`;
      const itemGroup = itemGroups.get(itemKey) ?? {
        name,
        category,
        quantity: 0,
        requests: 0,
        requestIds: new Set<number>(),
      };
      itemGroup.quantity += item.quantity;
      if (!itemGroup.requestIds.has(request.id)) {
        itemGroup.requestIds.add(request.id);
        itemGroup.requests += 1;
      }
      itemGroups.set(itemKey, itemGroup);
      requestCategories.add(category);
    }
    requestCategories.forEach((category) =>
      categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1),
    );
  }

  const sortedItems = [...itemGroups.values()]
    .map(({ requestIds: _requestIds, ...item }) => item)
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));

  return {
    total: inPeriod.length,
    approved: inPeriod.filter((request) => request.status === 'APPROVED').length,
    pending: inPeriod.filter((request) => request.status === 'SUBMITTED').length,
    returned: inPeriod.filter((request) => returnedStatuses.has(request.status)).length,
    rejected: inPeriod.filter((request) => request.status === 'REJECTED').length,
    emergencies: inPeriod.filter((request) => request.is_emergency).length,
    activity: months.map(({ key, label }) => ({
      month: label,
      requests: monthlyRequestCounts.get(key) ?? 0,
    })),
    items: sortedItems.slice(0, 6),
    categories: [...categoryCounts.entries()]
      .map(([name, quantity]) => ({ name, quantity }))
      .filter(({ quantity }) => quantity > 0)
      .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)),
    recentRequests: [...inPeriod]
      .sort(
        (a, b) =>
          Date.parse(b.submitted_at || b.created_at) - Date.parse(a.submitted_at || a.created_at),
      )
      .slice(0, 4),
    processRequests: inPeriod,
  };
}

type RequesterDashboardFilters = {
  startDate: string;
  endDate: string;
};

function currentDashboardMonths() {
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Kampala' }));
  const formatDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { today, formatDate };
}

function defaultDashboardFilters(): RequesterDashboardFilters {
  const { today, formatDate } = currentDashboardMonths();
  const start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
  return {
    startDate: formatDate(start),
    endDate: formatDate(today),
  };
}

function dashboardDateKey(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = dashboardDateFormatter.formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function periodMonths(startDate: string, endDate: string) {
  const current = new Date(`${startDate.slice(0, 7)}-01T00:00:00Z`);
  const end = new Date(`${endDate.slice(0, 7)}-01T00:00:00Z`);
  const months: { key: string; label: string }[] = [];
  while (current <= end) {
    const key = `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }).format(current);
    months.push({ key, label });
    current.setUTCMonth(current.getUTCMonth() + 1);
  }
  return months;
}

function useRequesterDashboardData() {
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [catalogueItems, setCatalogueItems] = useState<DashboardCatalogueItem[]>([]);
  const [categories, setCategories] = useState<DashboardCategory[]>([]);
  const [revision, setRevision] = useState(0);
  const [loadedRevision, setLoadedRevision] = useState<number | null>(null);
  const loading = loadedRevision !== revision;
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let catalogueError = '';
    Promise.all([
      requisitionsApi.listMine(controller.signal),
      listRecords<DashboardCatalogueItem>(
        '/api/catalogue/items/?page_size=100',
        controller.signal,
      ).catch((reason: unknown) => {
        catalogueError = reason instanceof Error ? reason.message : 'Catalogue request failed.';
        return [];
      }),
      listRecords<DashboardCategory>(
        '/api/frontend/categories/?page_size=100',
        controller.signal,
      ).catch((reason: unknown) => {
        catalogueError =
          catalogueError || (reason instanceof Error ? reason.message : 'Category request failed.');
        return [];
      }),
    ])
      .then(async ([records, catalogue, categoryRecords]) => {
        if (!controller.signal.aborted) {
          setRequests(await resolveRequesterVisibleStatuses(records, controller.signal));
          if (controller.signal.aborted) return;
          setCatalogueItems(catalogue);
          setCategories(categoryRecords);
          setError('');
          setNotice(
            catalogueError
              ? `Requests loaded, but category summaries may be incomplete: ${catalogueError}`
              : '',
          );
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Unable to load dashboard analytics.',
          );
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
    catalogueItems,
    categories,
    loading,
    error,
    notice,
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
  const [appliedFilters] = useState(defaultDashboardFilters);
  const [query, setQuery] = useState('');
  const [searchHost, setSearchHost] = useState<HTMLElement | null>(null);
  const sessionUser = useCurrentSessionUser();
  useEffect(() => {
    setSearchHost(document.getElementById('requester-header-search'));
  }, []);
  const { requests, catalogueItems, categories, loading, error, notice, retry } =
    useRequesterDashboardData();
  const periodSummary = useMemo(
    () =>
      aggregateRequesterPeriod(
        requests,
        catalogueItems,
        categories,
        appliedFilters.startDate,
        appliedFilters.endDate,
      ),
    [requests, catalogueItems, categories, appliedFilters.startDate, appliedFilters.endDate],
  );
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
  const maxItem = Math.max(1, ...periodSummary.items.map((item) => item.quantity));
  const firstName = (sessionUser?.name || profileName)?.trim().split(/\s+/)[0];
  const hour = Number(
    new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Kampala',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  );
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const searchControl = (
    <label className="requester-search requester-top-search">
      <LuSearch size={18} aria-hidden="true" />
      <span className="sr-only">Search requests</span>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search your requests…"
      />
      {query && (
        <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
          <LuX size={16} />
        </button>
      )}
    </label>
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
          <p className="requester-eyebrow">MY WORKSPACE</p>
          <h1>
            {greeting}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="requester-dashboard-subtitle">
            Create a requisition or check the progress of a request.
          </p>
        </div>
        <DashboardButton
          variant="primary"
          className="requester-create-button"
          onClick={() => navigate('Create Requisition')}
        >
          <LuFilePlus2 aria-hidden="true" />
          New request
        </DashboardButton>
      </header>

      {error && <DashboardFeedback message={error} onRetry={retry} />}
      {!error && notice && <DashboardFeedback message={notice} />}

      <section className="requester-metrics" aria-label="Request summary">
        {metrics.map(({ label, value, icon, tone }, index) => (
          <DashboardMetricCard
            key={label}
            label={label}
            value={loading || error ? '—' : value.toLocaleString()}
            icon={icon}
            tone={tone}
            detail={
              ['submitted', 'awaiting a decision', 'moving forward', 'drafts & corrections'][index]
            }
          />
        ))}
      </section>

      <div className="requester-primary-grid">
        <DashboardPanel
          title="Your requests"
          description="Track updates and next steps in one place."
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
            <EmptyInsight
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
              <EmptyInsight text="You're all caught up. No drafts or returned requests need action." />
            )}
          </DashboardPanel>
          <DashboardPanel title="Quick guide" className="requester-guide-panel">
            <ol className="requester-guide-list">
              <li>
                <span>1</span>
                <p>Choose items and quantities</p>
              </li>
              <li>
                <span>2</span>
                <p>Add purpose and submit</p>
              </li>
              <li>
                <span>3</span>
                <p>Follow progress under My requests</p>
              </li>
            </ol>
          </DashboardPanel>
        </div>
      </div>

      <section className="requester-insights" aria-labelledby="requester-insights-title">
        <div className="requester-insights-heading">
          <div>
            <h2 id="requester-insights-title">A few helpful insights</h2>
            <p>Optional summaries, kept below the actions you use most.</p>
          </div>
        </div>
        <div className="requester-insights-grid">
          <DashboardPanel
            title="Requests over time"
            description="The last six months"
            className="requester-insight-panel"
          >
            {loading ? (
              <LoadingRows />
            ) : periodSummary.activity.length ? (
              <RequesterActivityOverview data={periodSummary.activity} />
            ) : (
              <EmptyInsight text="No request activity in this period." />
            )}
          </DashboardPanel>
          <DashboardPanel title="Most requested items" className="requester-insight-panel">
            {loading ? (
              <LoadingRows />
            ) : periodSummary.items.length ? (
              <ul className="requester-preview-list">
                {periodSummary.items.slice(0, 2).map((item) => (
                  <li key={`${item.name}-${item.category}`}>
                    <div className="requester-item-line">
                      <div>
                        <strong>{item.name}</strong>
                        <span>
                          {item.category} · {item.requests}{' '}
                          {item.requests === 1 ? 'request' : 'requests'}
                        </span>
                      </div>
                      <b>{item.quantity}</b>
                    </div>
                    <div className="requester-bar-track">
                      <span style={{ width: `${(item.quantity / maxItem) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyInsight text="Requested items will appear here." />
            )}
          </DashboardPanel>
          <DashboardPanel
            title="Requests by category"
            className="requester-insight-panel requester-categories-panel"
          >
            {loading ? (
              <LoadingRows />
            ) : periodSummary.categories.length ? (
              <ul>
                {periodSummary.categories
                  .filter((category) => category.quantity > 0)
                  .slice(0, 2)
                  .map((category) => (
                    <li key={category.name}>
                      <span>{category.name}</span>
                      <strong>{category.quantity}</strong>
                    </li>
                  ))}
              </ul>
            ) : (
              <EmptyInsight text="Category summaries will appear after you submit a request." />
            )}
          </DashboardPanel>
        </div>
      </section>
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

function EmptyInsight({ text }: { text: string }) {
  return <DashboardEmptyState text={text} />;
}

function RequesterActivityOverview({ data }: { data: { month: string; requests: number }[] }) {
  const maximum = Math.max(1, ...data.map((point) => point.requests));
  const points = data.map((point, index) => ({
    ...point,
    x: 14 + (index / Math.max(1, data.length - 1)) * 272,
    y: 56 - (point.requests / maximum) * 42,
  }));
  return (
    <div
      className="requester-overview-chart"
      role="img"
      aria-label={`Monthly request activity: ${data.map(({ month, requests }) => `${month}, ${requests} requests`).join('; ')}`}
    >
      <svg viewBox="0 0 300 80" preserveAspectRatio="none">
        {[14, 35, 56].map((y) => (
          <line key={y} x1="0" x2="300" y1={y} y2={y} className="requester-chart-gridline" />
        ))}
        <polyline
          points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
          className="requester-trend-line"
        />
        {points.map((point) => (
          <g key={point.month}>
            <circle cx={point.x} cy={point.y} r="3" className="requester-trend-dot">
              <title>{`${point.month}: ${point.requests} requests`}</title>
            </circle>
            <text x={point.x} y="77" textAnchor="middle" className="requester-chart-axis">
              {point.month.slice(0, 3)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
