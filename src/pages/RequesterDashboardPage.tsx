import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  LuChartNoAxesCombined,
  LuArrowRight,
  LuClock3,
  LuCircleCheck,
  LuPackage,
  LuTruck,
  LuTriangleAlert,
} from 'react-icons/lu';
import { requisitionsApi, resolveRequesterVisibleStatuses, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { deliveriesApi } from '../api/requests/deliveries.ts';
import { Calendar } from '../components/admin-dashboard/Calendar.tsx';
import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { listRecords } from '../hooks/useApiCollection.ts';
import {
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

const categoryColors = ['#7660f5', '#68d0df', '#64ed88', '#ef6c83', '#f3d36a', '#b08cf5'];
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
    if (name) knownCategoryNames.set(name.toLocaleLowerCase(), knownCategoryNames.get(name.toLocaleLowerCase()) || name);
  });
  const categoryCounts = new Map([...knownCategoryNames.values()].map((name) => [name, 0]));

  for (const request of inPeriod) {
    const date = dashboardDateKey(request.submitted_at || request.created_at);
    const month = date.slice(0, 7);
    monthlyRequestCounts.set(month, (monthlyRequestCounts.get(month) ?? 0) + 1);

    for (const item of request.items) {
      const catalogueItem = item.catalogue_item
        ? catalogueById.get(String(item.catalogue_item))
        : undefined;
      const name = item.catalogue_item_name || item.custom_name || 'Custom item';
      const rawCategory = catalogueItem?.category?.trim() || request.category?.trim() || 'Uncategorized';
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
      categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + item.quantity);
    }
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
          setError(
            catalogueError
              ? `Requests loaded, but some category analytics may be incomplete: ${catalogueError}`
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
      if ((event as CustomEvent<{ path?: string }>).detail?.path === '/api/requisitions/') refresh();
    };
    const refreshWhenVisible = () => { if (!document.hidden) refresh(); };
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
    window.addEventListener('greenhill:records-changed', refreshForChangedRequests);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('greenhill:records-changed', refreshForChangedRequests);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  return {
    requests,
    catalogueItems,
    categories,
    loading,
    error,
    retry: () => setRevision((value) => value + 1),
  };
}

export function RequesterDashboardPage() {
  const [filterValues, setFilterValues] = useState(defaultDashboardFilters);
  const [appliedFilters, setAppliedFilters] = useState(filterValues);
  const [filterError, setFilterError] = useState('');
  const { requests, catalogueItems, categories, loading, error, retry } =
    useRequesterDashboardData();
  const [processTimeResult, setProcessTimeResult] = useState<{
    key: string;
    times: Record<string, { days: number | null; count: number }>;
  }>({ key: '', times: {} });
  const dashboardMonthRange = currentDashboardMonths();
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
  const processRequestsKey = periodSummary.processRequests
    .map((request) => `${request.id}:${request.status}:${request.updated_at}`)
    .join('|');
  const processTimes = processTimeResult.key === processRequestsKey ? processTimeResult.times : {};
  const metrics = [
    {
      label: 'Total requests',
      value: periodSummary.total,
      icon: LuChartNoAxesCombined,
      tone: 'violet',
    },
    {
      label: 'Approved requests',
      value: periodSummary.approved,
      icon: LuCircleCheck,
      tone: 'green',
    },
    {
      label: 'Pending requests',
      value: periodSummary.pending,
      icon: LuClock3,
      tone: 'amber',
    },
    {
      label: 'Returned requests',
      value: periodSummary.returned,
      icon: LuArrowRight,
      tone: 'rose',
    },
    {
      label: 'Rejected requests',
      value: periodSummary.rejected,
      icon: LuTriangleAlert,
      tone: 'red',
    },
    {
      label: 'Emergency requests',
      value: periodSummary.emergencies,
      icon: LuTriangleAlert,
      tone: 'rose',
    },
  ];
  useEffect(() => {
    const controller = new AbortController();
    const processRequests = periodSummary.processRequests;
    void Promise.all(processRequests.map(async (record) => {
      const historyResult = await requisitionsApi.approvalHistory(record.id, controller.signal).catch(() => null);
      const history = historyResult?.history?.slice().sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)) ?? [];
      const stageDurations: Record<string, number[]> = { Approval: [], Procurement: [], Accounting: [], Delivery: [] };
      const submitted = Date.parse(record.submitted_at || record.created_at);
      const approvedEvents = history.filter((event) => /approved/i.test(event.action));
      if (record.status === 'APPROVED' && Number.isFinite(submitted) && approvedEvents.length) {
        const approvedAt = Date.parse(approvedEvents[approvedEvents.length - 1]!.timestamp);
        if (approvedAt >= submitted) stageDurations.Approval.push((approvedAt - submitted) / 86_400_000);
      }
      history.forEach((event, index) => {
        const stage = (event.stage || '').toLowerCase();
        const key = /procurement/i.test(stage) ? 'Procurement' : /budget|finance|account/i.test(stage) ? 'Accounting' : null;
        if (!key) return;
        const startedAt = index > 0 ? Date.parse(history[index - 1]!.timestamp) : submitted;
        const endedAt = Date.parse(event.timestamp);
        if (Number.isFinite(startedAt) && Number.isFinite(endedAt) && endedAt >= startedAt) stageDurations[key].push((endedAt - startedAt) / 86_400_000);
      });
      if (['DELIVERED', 'RECEIVED', 'VERIFIED'].includes(record.status)) {
        const delivery = await deliveriesApi.getForRequisition(record.id, controller.signal).catch(() => null);
        const deliveredAt = delivery?.delivered_at ? Date.parse(delivery.delivered_at) : Number.NaN;
        if (Number.isFinite(submitted) && Number.isFinite(deliveredAt) && deliveredAt >= submitted) stageDurations.Delivery.push((deliveredAt - submitted) / 86_400_000);
      }
      return stageDurations;
    })).then((results) => {
      if (controller.signal.aborted) return;
      const totals: Record<string, number[]> = { Approval: [], Procurement: [], Accounting: [], Delivery: [] };
      results.forEach((durations) => Object.entries(durations).forEach(([stage, values]) => totals[stage]!.push(...values)));
      const times = Object.fromEntries(Object.entries(totals).map(([stage, values]) => [stage, {
        days: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
        count: values.length,
      }]));
      setProcessTimeResult({ key: processRequestsKey, times });
    });
    return () => controller.abort();
  }, [processRequestsKey, periodSummary.processRequests]);
  const maxItem = Math.max(1, ...periodSummary.items.map((item) => item.quantity));
  const categoryTotal = periodSummary.categories.reduce(
    (sum, category) => sum + category.quantity,
    0,
  );

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const start = Date.parse(`${filterValues.startDate}T00:00:00Z`);
    const end = Date.parse(`${filterValues.endDate}T00:00:00Z`);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      setFilterError('Choose a valid date range.');
      return;
    }
    if (end - start > 365 * 86400000) {
      setFilterError('Choose a date range of at most 366 days.');
      return;
    }
    setFilterError('');
    setAppliedFilters(filterValues);
  }

  function resetFilters() {
    const defaults = defaultDashboardFilters();
    setFilterValues(defaults);
    setAppliedFilters(defaults);
    setFilterError('');
  }

  return (
    <section
      className="requester-dashboard-page uniform-page flex flex-col gap-5"
      aria-label="Requester dashboard"
    >
      {error && (
        <div className="requests-message requests-message--error" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button" onClick={retry}>
            Retry
          </button>
        </div>
      )}

      <DashboardLayout title="Requester dashboard layout" className="dashboard-layout--requester">
        <div className="dashboard-slot dashboard-slot--filters">
          <form
            className="requester-dashboard-filters"
            aria-label="Filter requester analytics"
            onSubmit={applyFilters}
          >
            <h2>Filter By</h2>
            <label>
              <span>From date</span>
              <input
                aria-label="Filter from date"
                type="date"
                required
                max={filterValues.endDate}
                value={filterValues.startDate}
                onChange={(event) =>
                  setFilterValues((current) => ({ ...current, startDate: event.target.value }))
                }
              />
            </label>
            <label>
              <span>To date</span>
              <input
                aria-label="Filter to date"
                type="date"
                required
                min={filterValues.startDate}
                max={dashboardMonthRange.formatDate(dashboardMonthRange.today)}
                value={filterValues.endDate}
                onChange={(event) =>
                  setFilterValues((current) => ({ ...current, endDate: event.target.value }))
                }
              />
            </label>
            <div className="requester-filter-actions">
              <button type="submit" aria-label="Apply requester filters">
                Apply
              </button>
              <button type="button" onClick={resetFilters}>
                Reset
              </button>
            </div>
            {filterError && (
              <p className="requester-filter-error" role="alert">
                {filterError}
              </p>
            )}
          </form>
        </div>
        <div className="dashboard-slot dashboard-slot--statistics">
          <div className="dashboard-stats requester-dashboard-stats">
            {metrics.map(({ label, value, icon: Icon, tone }) => (
              <article
                key={label}
                className={`requester-kpi requester-kpi--${tone} rounded-xl border border-line p-5 shadow-sm`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-muted">{label}</p>
                  <span className="requester-kpi-icon">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 text-3xl font-bold text-content" aria-live="polite">
                  {loading || error || value === null ? '—' : value.toLocaleString()}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div className="requester-dashboard-top-grid">
          <div className="requester-dashboard-primary">
            <div className="requester-dashboard-charts">
              <div className="dashboard-slot dashboard-slot--activity">
                <section className="requester-analytics-panel requester-trend-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
                  <div className="mb-4">
                    <h2 className="text-lg font-semibold text-content">Request activity</h2>
                  </div>
                  {loading ? (
                    <LoadingRows />
                  ) : periodSummary.activity.length ? (
                    <RequestActivityLineChart data={periodSummary.activity} />
                  ) : (
                    <EmptyInsight text="No requests in this period." />
                  )}
                </section>
              </div>

              <div className="dashboard-slot dashboard-slot--modules">
                <section className="requester-analytics-panel requester-department-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
                  <div className="mb-4">
                    <h2 className="text-lg font-semibold text-content">Requests by category</h2>
                  </div>
                  {loading ? (
                    <LoadingRows />
                  ) : periodSummary.categories.length ? (
                    <div
                      className="requester-radar-chart"
                      role="img"
                      aria-label={`Requests by category: ${periodSummary.categories
                        .map(({ name, quantity }) => `${name}: ${quantity} items`)
                        .join(', ')}`}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart
                          data={periodSummary.categories.map(({ name, quantity }) => ({
                            name,
                            requests: quantity,
                          }))}
                          outerRadius="68%"
                        >
                          <PolarGrid stroke="#566076" />
                          <PolarAngleAxis
                            dataKey="name"
                            tick={{
                              fill: '#c3c8d5',
                              fontSize: periodSummary.categories.length > 10 ? 6 : 8,
                            }}
                            tickLine={false}
                          />
                          <PolarRadiusAxis
                            angle={90}
                            domain={[0, 'auto']}
                            tick={false}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              background: '#171d2c',
                              border: '1px solid #3b4358',
                              borderRadius: 8,
                              color: '#f5f6fb',
                              fontSize: 10,
                            }}
                            formatter={(value) => [`${value ?? 0} items`, 'Requested']}
                          />
                          <Radar
                            dataKey="requests"
                            stroke="#8b70ff"
                            fill="#7654f6"
                            fillOpacity={0.48}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <EmptyInsight text="No category totals to show yet." />
                  )}
                  {!loading && periodSummary.categories.length > 0 && (
                    <ul className="requester-radar-quantities" aria-label="Category quantities">
                      {periodSummary.categories.map(({ name, quantity }, index) => (
                        <li key={name}><i style={{ backgroundColor: categoryColors[index % categoryColors.length] }} />
                          <span title={name}>{name}</span><strong>{quantity}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </div>

          <aside className="requester-dashboard-rail">
            <div className="dashboard-slot dashboard-slot--calendar">
              <Calendar />
            </div>
            <div className="dashboard-slot dashboard-slot--overview">
              <section className="requester-analytics-panel requester-monthly-overview rounded-xl border border-line bg-surface p-5 shadow-sm">
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-content">Activity overview</h2>
                </div>
                {loading ? (
                  <LoadingRows />
                ) : periodSummary.activity.length ? (
                  <RequesterActivityOverview data={periodSummary.activity} />
                ) : (
                  <EmptyInsight text="No request activity in this period." />
                )}
              </section>
            </div>
          </aside>
        </div>

        <div className="requester-dashboard-bottom-grid">
          <div className="dashboard-slot dashboard-slot--users">
            <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-content">Your most requested items</h2>
                </div>
                <span className="requester-panel-icon">
                  <LuPackage size={19} />
                </span>
              </div>
              {loading ? (
                <LoadingRows />
              ) : periodSummary.items.length ? (
                <ul className="space-y-4">
                  {periodSummary.items.slice(0, 5).map((item) => (
                    <li key={`${item.name}-${item.category}`}>
                      <div className="mb-1 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-content">{item.name}</p>
                          <p className="text-xs text-muted">
                            {item.category} · {item.requests} requests
                          </p>
                        </div>
                        <strong className="shrink-0 text-sm text-content">{item.quantity}</strong>
                      </div>
                      <div className="requester-bar-track">
                        <span style={{ width: `${(item.quantity / maxItem) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyInsight text="No requested items to show yet." />
              )}
            </section>
          </div>

          <div className="dashboard-slot dashboard-slot--recent">
            <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-content">Recent requests</h2>
                </div>
                <span className="requester-panel-icon">
                  <LuPackage size={19} />
                </span>
              </div>
              {loading ? (
                <LoadingRows />
              ) : periodSummary.recentRequests.length ? (
                <ul className="space-y-4">
                  {periodSummary.recentRequests.map((request) => (
                    <li key={request.id} className="requester-recent-request">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-content">
                          {request.title || 'Untitled request'}
                        </p>
                        <p className="text-xs text-muted">
                          {new Intl.DateTimeFormat('en-GB', {
                            timeZone: 'Africa/Kampala',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }).format(new Date(request.submitted_at || request.created_at))}
                        </p>
                      </div>
                      <span
                        className={`requester-status requester-status--${request.status.toLowerCase()}`}
                      >
                        {request.status_display || request.status}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyInsight text="No recent requests in this period." />
              )}
            </section>
          </div>

          <div className="dashboard-slot dashboard-slot--accounts">
            <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-content">Most requested by category</h2>
                </div>
                <span className="requester-panel-icon">
                  <LuPackage size={19} />
                </span>
              </div>
              {loading ? (
                <LoadingRows />
              ) : periodSummary.categories.length ? (
                <>
                  <div className="requester-donut-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={periodSummary.categories}
                          dataKey="quantity"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius="57%"
                          outerRadius="88%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {periodSummary.categories.map((category, index) => (
                            <Cell
                              key={category.name}
                              fill={categoryColors[index % categoryColors.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: '#171d2c',
                            border: '1px solid #3b4358',
                            borderRadius: 8,
                            color: '#f5f6fb',
                            fontSize: 10,
                          }}
                          formatter={(value) => [`${value ?? 0} items`, 'Requested']}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="requester-donut-total">
                      <strong>{categoryTotal.toLocaleString()}</strong>
                      <span>items</span>
                    </div>
                  </div>
                  <ul className="requester-category-legend">
                    {periodSummary.categories.map((category, index) => (
                      <li key={category.name}>
                        <span className="requester-legend-name">
                          <i
                            style={{ background: categoryColors[index % categoryColors.length] }}
                          />
                          {category.name}
                        </span>
                        <strong>{category.quantity}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <EmptyInsight text="No category totals to show yet." />
              )}
            </section>
          </div>

          <div className="dashboard-slot dashboard-slot--configuration">
            <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><h2 className="text-lg font-semibold text-content">Average Time</h2></div>
                <span className="requester-panel-icon">
                  <LuTruck size={19} />
                </span>
              </div>
              {loading ? <LoadingRows /> : <div className="requester-process-times">
                {(['Approval', 'Procurement', 'Accounting', 'Delivery'] as const).map((stage) => {
                  const metric = processTimes[stage];
                  const days = metric?.days ?? null;
                  const segments = days === null ? 0 : Math.max(1, Math.min(7, Math.ceil(days)));
                  return <div className={`requester-process-time requester-process-time--${stage.toLowerCase()}`} key={stage}>
                    <div><strong>{stage}</strong><span>{days === null ? 'Not available' : `${days.toFixed(1)} days${metric.count > 1 ? ` · ${metric.count} requests` : ''}`}</span></div>
                    <div className="requester-process-segments" aria-label={days === null ? `${stage} duration unavailable` : `Average ${stage.toLowerCase()} time ${days.toFixed(1)} days`}>
                      {Array.from({ length: 7 }, (_, index) => <i key={index} className={index < segments ? 'is-filled' : ''} />)}
                    </div>
                  </div>;
                })}
              </div>}
            </section>
          </div>
        </div>
      </DashboardLayout>
    </section>
  );
}

function LoadingRows() {
  return (
    <p className="py-8 text-center text-sm text-muted" role="status">
      Loading analytics…
    </p>
  );
}

function EmptyInsight({ text }: { text: string }) {
  return <p className="py-8 text-center text-sm text-muted">{text}</p>;
}

function RequesterActivityOverview({ data }: { data: { month: string; requests: number }[] }) {
  const maximum = Math.max(1, ...data.map((point) => point.requests));
  return (
    <div
      className="requester-overview-chart"
      role="img"
      aria-label={`Monthly request activity: ${data
        .map(({ month, requests }) => `${month}, ${requests} requests`)
        .join('; ')}`}
    >
      <svg viewBox="0 0 600 200" preserveAspectRatio="none">
        {[0, 1, 2, 3].map((step) => {
          const y = 160 - step * 45;
          return (
            <g key={step}>
              <line x1="30" x2="590" y1={y} y2={y} className="requester-chart-gridline" />
              <text x="22" y={y + 3} textAnchor="end" className="requester-chart-axis">
                {Math.round((maximum * step) / 3)}
              </text>
            </g>
          );
        })}
        {data.map((point, index) => {
          const width = 540 / Math.max(data.length, 1);
          const height = (point.requests / maximum) * 135;
          const x = 35 + index * width;
          return (
            <g key={point.month}>
              <rect
                x={x + 4}
                y={160 - height}
                width={Math.max(5, width - 9)}
                height={height}
                rx="5"
                className="requester-overview-bar"
              >
                <title>
                  {point.month}: {point.requests} requests
                </title>
              </rect>
              <text x={x + width / 2} y="185" textAnchor="middle" className="requester-chart-axis">
                {point.month.slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="requester-overview-total">
        {data.reduce((total, point) => total + point.requests, 0)} requests in this period
      </p>
    </div>
  );
}

function RequestActivityLineChart({ data }: { data: { month: string; requests: number }[] }) {
  const width = 620;
  const height = 230;
  const left = 42;
  const right = 14;
  const top = 12;
  const bottom = 34;
  const plotHeight = height - top - bottom;
  const plotWidth = width - left - right;
  const maximum = Math.max(1, ...data.map((point) => point.requests));
  const points = data.map((point, index) => ({
    ...point,
    x: left + (data.length <= 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth),
    y: top + plotHeight - (point.requests / maximum) * plotHeight,
  }));
  const linePath = points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const middle = (previous.x + point.x) / 2;
    return `${path} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const first = points[0];
  const last = points[points.length - 1];
  const areaPath = `${linePath} L ${last.x} ${top + plotHeight} L ${first.x} ${top + plotHeight} Z`;

  return (
    <div
      className="requester-line-chart"
      role="img"
      aria-label="Monthly request activity line chart"
    >
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="requester-activity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b70ff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#7654f6" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((step) => {
          const y = top + (plotHeight / 3) * step;
          const value = Math.round(maximum * (1 - step / 3));
          return (
            <g key={step}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                className="requester-chart-gridline"
              />
              <text x={left - 8} y={y + 3} textAnchor="end" className="requester-chart-axis">
                {value}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill="url(#requester-activity-fill)" />
        <path d={linePath} className="requester-chart-line" />
        {points.map((point) => (
          <g key={point.month}>
            <circle cx={point.x} cy={point.y} r="4" className="requester-chart-point" />
            <text x={point.x} y={height - 9} textAnchor="middle" className="requester-chart-axis">
              {point.month}
            </text>
            <title>{`${point.month}: ${point.requests} requests`}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}
