import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { useState } from 'react';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import {
  LuArrowUpRight,
  LuChartColumn,
  LuCircleCheck,
  LuClock3,
  LuSearch,
  LuWallet,
} from 'react-icons/lu';

const kpiMetrics = [
  {
    id: 'monthly-spend',
    title: 'Monthly spend',
    value: 'UGX 486.5M',
    subtitle: 'Monthly trend · all units',
    icon: LuWallet,
    iconClass: 'bg-sky-50 text-sky-700',
  },
  {
    id: 'budget-used',
    title: 'Budget used',
    value: '76%',
    subtitle: 'View by department',
    icon: LuChartColumn,
    iconClass: 'bg-emerald-50 text-emerald-700',
  },
  {
    id: 'supplier-score',
    title: 'Supplier score',
    value: '91 / 100',
    subtitle: 'Performance ranking',
    icon: LuCircleCheck,
    iconClass: 'bg-amber-50 text-amber-700',
  },
  {
    id: 'assigned-actions',
    title: 'Assigned actions',
    value: '12',
    subtitle: 'Approvals and alerts',
    icon: LuClock3,
    iconClass: 'bg-rose-50 text-rose-700',
  },
];

const spendMonths = [
  { month: 'Jan', value: 20, displayAmount: 'UGX 18.2M' },
  { month: 'Feb', value: 28, displayAmount: 'UGX 24.5M' },
  { month: 'Mar', value: 24, displayAmount: 'UGX 21.0M' },
  { month: 'Apr', value: 38, displayAmount: 'UGX 33.5M' },
  { month: 'May', value: 32, displayAmount: 'UGX 29.1M' },
  { month: 'Jun', value: 48, displayAmount: 'UGX 42.0M' },
  { month: 'Jul', value: 42, displayAmount: 'UGX 38.6M' },
  { month: 'Aug', value: 62, displayAmount: 'UGX 51.2M' },
  { month: 'Sep', value: 58, displayAmount: 'UGX 49.0M' },
  { month: 'Oct', value: 68, displayAmount: 'UGX 58.4M' },
  { month: 'Nov', value: 80, displayAmount: 'UGX 68.2M', projected: true },
  { month: 'Dec', value: 95, displayAmount: 'UGX 78.5M', projected: true },
];

const healthMetrics = [
  { id: 'within-budget', label: 'Requests within budget', percentage: 92 },
  { id: 'on-time-delivery', label: 'On-time delivery', percentage: 84 },
  { id: 'po-coverage', label: 'PO coverage', percentage: 91 },
  { id: 'invoice-match', label: 'Invoice match rate', percentage: 76 },
];

const recentActivities = [
  {
    id: 'act-1',
    reference: 'REQ-2418',
    requestSupplier: 'Medical supplies · Ward A',
    owner: 'J. Okello',
    amount: 'UGX 12.4M',
    statusLabel: 'In review',
    updated: 'Today',
  },
  {
    id: 'act-2',
    reference: 'PO-1083',
    requestSupplier: 'IT equipment · Byteworks',
    owner: 'P. Nansubuga',
    amount: 'UGX 48.8M',
    statusLabel: 'Ordered',
    updated: 'Today',
  },
  {
    id: 'act-3',
    reference: 'BUD-4102',
    requestSupplier: 'Clinical supplies · Ward A',
    owner: 'Finance',
    amount: 'UGX 38.6M',
    statusLabel: 'Available',
    updated: 'Today',
  },
  {
    id: 'act-4',
    reference: 'ALERT-019',
    requestSupplier: 'Supplier delivery · Crestline',
    owner: 'Procurement',
    amount: '—',
    statusLabel: 'Review',
    updated: 'Yesterday',
  },
];

export function ExecutiveDashboardPage({ onViewAll }: { onViewAll?: () => void } = {}) {
  const budgetUsed = kpiMetrics.find((metric) => metric.id === 'budget-used')!.value;
  const [activeMonth, setActiveMonth] = useState<string | null>(null);

  return (
    <RoleDashboardLayout
      eyebrow="Home / Dashboard"
      title="Overview"
      description="Monitor institutional spend, approvals, suppliers and procurement performance."
      className="executive-dashboard"
      metrics={kpiMetrics.map((metric, index) => ({
        label: metric.title,
        value: metric.value,
        detail: metric.subtitle,
        icon: metric.icon,
        tone: (['blue', 'green', 'amber', 'violet'] as const)[index],
      }))}
      actions={
        <label className="executive-search">
          <LuSearch size={15} aria-hidden="true" />
          <input aria-label="Search anything" placeholder="Search anything" />
        </label>
      }
    >
      <section className="overview-charts">
        <article className="executive-panel">
          <div className="card-heading">
            <h2>Activity status</h2>
          </div>
          <OverviewStatusChart
            label="Recent activity status distribution"
            value={recentActivities.length}
            items={[...new Set(recentActivities.map((item) => item.statusLabel))].map(
              (name, index) => ({
                name,
                value: recentActivities.filter((item) => item.statusLabel === name).length,
                colour: ['#f5bd4f', '#9980fa', '#ff9b7b', '#80b79b'][index],
              }),
            )}
          />
        </article>
        <article className="executive-panel rounded-xl border border-line bg-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Spend by month</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Actual spend · UGX</p>
            </div>
            <span className="text-xs text-muted">This year</span>
          </div>

          <div className="overflow-x-auto">
            <div
              className="executive-chart flex h-32 min-w-0 items-end justify-between gap-1 px-1 pt-6 sm:gap-2"
              aria-label="Monthly procurement spend bar chart"
              role="group"
            >
              {spendMonths.map((item) => {
                const isActive = activeMonth === item.month;

                return (
                  <button
                    key={item.month}
                    type="button"
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    aria-label={`${item.month}: ${item.displayAmount}${item.projected ? ', projected' : ''}`}
                    onMouseEnter={() => setActiveMonth(item.month)}
                    onMouseLeave={() => setActiveMonth(null)}
                    onFocus={() => setActiveMonth(item.month)}
                    onBlur={() => setActiveMonth(null)}
                  >
                    {isActive && (
                      <span
                        className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg"
                        style={{
                          left: '50%',
                          bottom: `calc(${item.value}% + 8px)`,
                        }}
                        aria-hidden="true"
                      >
                        {item.displayAmount}
                        {item.projected ? ' · Projected' : ''}
                      </span>
                    )}
                    <span
                      className={`w-full rounded-t-sm transition-colors duration-200 ${
                        item.projected
                          ? item.month === 'Dec'
                            ? 'bg-sky-700 group-hover:bg-sky-600'
                            : 'bg-sky-600 group-hover:bg-sky-500'
                          : 'bg-sky-600 group-hover:bg-sky-500'
                      }`}
                      style={{ height: `${item.value}%` }}
                      aria-hidden="true"
                    />
                    <span
                      className={`mt-2 text-[11px] font-medium ${
                        isActive ? 'text-content' : 'text-muted'
                      }`}
                    >
                      {item.month}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mb-0 mt-2 text-center text-[10px] text-muted">
            Illustrative preview figures
          </p>
        </article>

        <article className="executive-panel">
          <div className="card-heading">
            <h2>Budget utilization</h2>
          </div>
          <OverviewGauge
            percent={Number.parseFloat(budgetUsed)}
            caption="Utilized"
            left={{ value: budgetUsed, label: 'Used' }}
            right={{ value: '100%', label: 'Total' }}
          />
        </article>
      </section>

      <div className="overview-bottom">
        <section className="executive-activity overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Recent activity</h2>
            </div>
            <button type="button" className="executive-view-all" onClick={onViewAll}>
              View all
              <LuArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left">
              <thead>
                <tr className="border-y border-line text-[9px] uppercase text-muted">
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Request / supplier
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Amount
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentActivities.map((activity) => (
                  <tr key={activity.id} className="border-b border-line last:border-0 text-[10px]">
                    <td className="px-4 py-2.5">
                      <strong>{activity.requestSupplier}</strong>
                      <small className="block text-muted">
                        {activity.reference}; {activity.owner}
                      </small>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted">{activity.amount}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-semibold ${
                          activity.statusLabel === 'Ordered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {activity.statusLabel}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted">{activity.updated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <article className="executive-panel rounded-xl border border-line bg-panel p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="m-0 text-base font-semibold">Procurement health</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
              ON TRACK
            </span>
          </div>

          <div className="space-y-3">
            {healthMetrics.map((metric) => (
              <div key={metric.id}>
                <div className="mb-1 flex items-center justify-between gap-3">
                  <span className="text-xs text-muted">{metric.label}</span>
                  <strong className="text-xs">{metric.percentage}%</strong>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  aria-label={`${metric.label}: ${metric.percentage}%`}
                >
                  <div
                    className="h-full rounded-full bg-sky-600"
                    style={{ width: `${metric.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </RoleDashboardLayout>
  );
}
