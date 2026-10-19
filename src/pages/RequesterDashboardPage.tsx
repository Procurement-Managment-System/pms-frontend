import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  LuChartNoAxesCombined,
  LuArrowRight,
  LuClipboardList,
  LuClock3,
  LuCircleCheck,
  LuFileClock,
  LuPackage,
  LuTruck,
  LuX,
} from 'react-icons/lu';
import {
  requisitionsApi,
  type RequisitionDashboardAnalytics,
  type RequisitionRecord,
} from '../api/requisitions';
import type { Navigate } from '../types';
import { Calendar } from '../components/dashboard/Calendar';
import { listRecords } from '../hooks/useApiCollection';
import {
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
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
const approvedStatuses = new Set(['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED']);

type DashboardCatalogueItem = { id: number; name: string; category: string };
type DashboardDepartment = { id: number | string; name: string; campus: string };

function aggregateRequesterPeriod(
  requests: RequisitionRecord[],
  catalogueItems: DashboardCatalogueItem[],
  departments: DashboardDepartment[],
  startDate: string,
  endDate: string,
) {
  const inPeriod = requests.filter((request) => {
    if (request.status === 'DRAFT') return false;
    const date = dashboardDateKey(request.created_at);
    return date >= startDate && date <= endDate;
  });
  const months = periodMonths(startDate, endDate);
  const monthlyRequestCounts = new Map<string, number>();
  const monthlyItemCounts = new Map<string, number>();
  const departmentCounts = new Map<string, { name: string; campus: string; requests: number }>();
  const requesterCounts = new Map<number, number>();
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
  const departmentById = new Map(
    departments.map((department) => [String(department.id), department]),
  );
  const categoryCounts = new Map<string, number>();

  for (const request of inPeriod) {
    const date = dashboardDateKey(request.created_at);
    const month = date.slice(0, 7);
    monthlyRequestCounts.set(month, (monthlyRequestCounts.get(month) ?? 0) + 1);

    requesterCounts.set(request.requester, (requesterCounts.get(request.requester) ?? 0) + 1);

    const departmentKey = String(request.department);
    const department = departmentById.get(departmentKey);
    const existingDepartment = departmentCounts.get(departmentKey);
    departmentCounts.set(departmentKey, {
      name: department?.name ?? request.department_name,
      campus: department?.campus ?? '',
      requests: (existingDepartment?.requests ?? 0) + 1,
    });

    for (const item of request.items) {
      const catalogueItem = item.catalogue_item
        ? catalogueById.get(String(item.catalogue_item))
        : undefined;
      const name = item.catalogue_item_name || item.custom_name || 'Custom item';
      const category = catalogueItem?.category || 'Uncategorized';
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
      monthlyItemCounts.set(month, (monthlyItemCounts.get(month) ?? 0) + item.quantity);
    }
  }

  const sortedItems = [...itemGroups.values()]
    .map(({ requestIds: _requestIds, ...item }) => item)
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));

  return {
    total: inPeriod.length,
    approved: inPeriod.filter((request) => approvedStatuses.has(request.status)).length,
    pending: inPeriod.filter((request) => request.status === 'SUBMITTED').length,
    activity: months.map(({ key, label }) => ({
      month: label,
      requests: monthlyRequestCounts.get(key) ?? 0,
    })),
    monthlyItems: months.map(({ key, label }) => ({
      month: label,
      quantity: monthlyItemCounts.get(key) ?? 0,
    })),
    departments: [...departmentCounts.values()]
      .sort((a, b) => b.requests - a.requests || a.name.localeCompare(b.name))
      .slice(0, 6),
    requesters: [...requesterCounts.entries()]
      .map(([id, count]) => ({ id, requests: count }))
      .sort((a, b) => b.requests - a.requests || a.id - b.id)
      .slice(0, 5),
    items: sortedItems.slice(0, 6),
    categories: [...categoryCounts.entries()]
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
      .slice(0, 6),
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

function useDashboardAnalytics() {
  const [data, setData] = useState<RequisitionDashboardAnalytics | null>(null);
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [catalogueItems, setCatalogueItems] = useState<DashboardCatalogueItem[]>([]);
  const [departments, setDepartments] = useState<DashboardDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      requisitionsApi.getDashboardAnalytics(controller.signal),
      requisitionsApi.list(controller.signal),
      listRecords<DashboardCatalogueItem>('/api/catalogue/items/?page_size=100', controller.signal),
      listRecords<DashboardDepartment>('/api/departments/?page_size=100', controller.signal),
    ])
      .then(([result, records, catalogue, departmentRecords]) => {
        if (!controller.signal.aborted) {
          setData(result);
          setRequests(records);
          setCatalogueItems(catalogue);
          setDepartments(departmentRecords);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : 'Unable to load dashboard analytics.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  return {
    data,
    requests,
    catalogueItems,
    departments,
    loading,
    error,
    retry: () => setRevision((value) => value + 1),
  };
}

export function RequesterDashboardPage({ navigate }: { navigate: Navigate }) {
  const [filterValues, setFilterValues] = useState(defaultDashboardFilters);
  const [appliedFilters, setAppliedFilters] = useState(filterValues);
  const [filterError, setFilterError] = useState('');
  const { data, requests, catalogueItems, departments, loading, error, retry } =
    useDashboardAnalytics();
  const dashboardMonthRange = currentDashboardMonths();
  const periodSummary = useMemo(
    () =>
      aggregateRequesterPeriod(
        requests,
        catalogueItems,
        departments,
        appliedFilters.startDate,
        appliedFilters.endDate,
      ),
    [requests, catalogueItems, departments, appliedFilters.startDate, appliedFilters.endDate],
  );
  const monthlyItems = periodSummary.monthlyItems;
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
      label: 'Rejected requests',
      value: data?.rejected,
      icon: LuX,
      tone: 'rose',
    },
  ];
  const maxItem = Math.max(1, ...periodSummary.items.map((item) => item.quantity));
  const maxMonthItems = Math.max(1, ...monthlyItems.map((item) => item.quantity));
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
      className="requester-dashboard-page uniform-page space-y-5"
      aria-labelledby="requester-dashboard-title"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 id="requester-dashboard-title" className="text-2xl font-bold text-content">
            Requester dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Request activity and procurement insights across campuses.
          </p>
        </div>
      </header>

      {error && (
        <div className="requests-message requests-message--error" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-button" onClick={retry}>
            Retry
          </button>
        </div>
      )}

      <div className="requester-dashboard-layout">
        <form
          className="requester-dashboard-filters"
          aria-label="Filter requester analytics"
          onSubmit={applyFilters}
        >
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
          <p className="requester-filter-note">
            Dates filter request and item summaries. Top requesters use IDs; rejected history and
            process times remain all-time.
          </p>
          {filterError && (
            <p className="requester-filter-error" role="alert">
              {filterError}
            </p>
          )}
        </form>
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
                {loading || error ? '—' : (value ?? 0).toLocaleString()}
              </p>
            </article>
          ))}
        </div>

        <div className="requester-dashboard-top-grid">
          <div className="requester-dashboard-primary">
            <div className="requester-dashboard-charts">
              <section className="requester-analytics-panel requester-trend-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-content">Request activity</h2>
                  <p className="text-sm text-muted">Requests created during the selected period</p>
                </div>
                {loading ? (
                  <LoadingRows />
                ) : periodSummary.activity.length ? (
                  <RequestActivityLineChart data={periodSummary.activity} />
                ) : (
                  <EmptyInsight text="No requests in this period." />
                )}
              </section>

              <section className="requester-analytics-panel requester-department-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-content">Requests by department</h2>
                  <p className="text-sm text-muted">Cross-campus requisition volume</p>
                </div>
                {loading ? (
                  <LoadingRows />
                ) : periodSummary.departments.length ? (
                  <div
                    className="requester-radar-chart"
                    role="img"
                    aria-label="Requests by department radar graph"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={periodSummary.departments} outerRadius="68%">
                        <PolarGrid stroke="#566076" />
                        <PolarAngleAxis dataKey="name" tick={{ fill: '#c3c8d5', fontSize: 8 }} />
                        <Tooltip
                          contentStyle={{
                            background: '#171d2c',
                            border: '1px solid #3b4358',
                            borderRadius: 8,
                            color: '#f5f6fb',
                            fontSize: 10,
                          }}
                          formatter={(value) => [`${value ?? 0} requests`, 'Requests']}
                          labelFormatter={(_, payload) => {
                            const row = payload?.[0]?.payload as { campus?: string } | undefined;
                            return row?.campus ?? '';
                          }}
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
                  <EmptyInsight text="No department totals to show yet." />
                )}
              </section>
            </div>
          </div>

          <aside className="requester-dashboard-rail">
            <Calendar />
            <section className="requester-analytics-panel requester-monthly-overview rounded-xl border border-line bg-surface p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-content">Monthly order overview</h2>
                <p className="text-sm text-muted">Items requested by month</p>
              </div>
              {loading ? (
                <LoadingRows />
              ) : monthlyItems.length ? (
                <ul className="space-y-3">
                  {monthlyItems.map((month) => (
                    <li className="requester-month-row" key={month.month}>
                      <span className="text-xs text-muted">{month.month}</span>
                      <span className="requester-month-row-track">
                        <span style={{ width: `${(month.quantity / maxMonthItems) * 100}%` }} />
                      </span>
                      <strong className="text-xs text-content">{month.quantity}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyInsight text="No item requests in this period." />
              )}
            </section>
          </aside>
        </div>

        <div className="requester-dashboard-bottom-grid">
          <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-content">Top requesters</h2>
                <p className="text-sm text-muted">Across all campuses</p>
              </div>
              <span className="requester-panel-icon">
                <LuClipboardList size={19} />
              </span>
            </div>
            {loading ? (
              <LoadingRows />
            ) : periodSummary.requesters.length ? (
              <ol className="space-y-3">
                {periodSummary.requesters.map((item, index) => (
                  <li key={item.id} className="requester-ranking-row">
                    <span className="requester-rank">{String(index + 1).padStart(2, '0')}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-content">Requester #{item.id}</p>
                      <p className="truncate text-xs text-muted">Requester ID</p>
                    </div>
                    <span className="requester-count">{item.requests} requests</span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyInsight text="No requester activity to show yet." />
            )}
          </section>

          <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-content">Most requested items</h2>
                <p className="text-sm text-muted">Ranked by total quantity requested</p>
              </div>
              <span className="requester-panel-icon">
                <LuPackage size={19} />
              </span>
            </div>
            {loading ? (
              <LoadingRows />
            ) : periodSummary.items.length ? (
              <ul className="space-y-4">
                {periodSummary.items.map((item) => (
                  <li key={`${item.name}-${item.category}`}>
                    <div className="mb-1 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-content">{item.name}</p>
                        <p className="text-xs text-muted">
                          {item.category} · {item.requests} requests
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-content">
                        {item.quantity}
                      </span>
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

          <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-content">Most requested by category</h2>
                <p className="text-sm text-muted">Item quantities in submitted requisitions</p>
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
                        <i style={{ background: categoryColors[index % categoryColors.length] }} />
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

          <section className="requester-analytics-panel rounded-xl border border-line bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-content">Average process time</h2>
                <p className="text-sm text-muted">Time between recorded workflow milestones</p>
              </div>
              <span className="requester-panel-icon">
                <LuTruck size={19} />
              </span>
            </div>
            {loading ? (
              <LoadingRows />
            ) : (
              <ul className="space-y-2">
                {(data?.average_times ?? []).map((stage) => (
                  <li key={stage.stage} className="requester-time-row">
                    <span className="flex items-center gap-2 font-medium text-content">
                      <LuFileClock size={16} aria-hidden="true" /> {stage.stage}
                    </span>
                    <span
                      className={
                        stage.average_days === null
                          ? 'text-xs text-muted'
                          : 'font-semibold text-content'
                      }
                    >
                      {stage.average_days === null
                        ? 'Not tracked yet'
                        : `${stage.average_days} days`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
              onClick={() => navigate('Requests')}
            >
              View requests <LuArrowRight size={15} aria-hidden="true" />
            </button>
          </section>
        </div>
      </div>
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

function RequestActivityLineChart({
  data,
}: {
  data: RequisitionDashboardAnalytics['monthly_requests'];
}) {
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
