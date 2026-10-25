import { useState } from 'react';
import {
  LuActivity,
  LuChartColumn,
  LuCircleCheck,
  LuClock3,
  LuWallet,
} from 'react-icons/lu';

const kpiMetrics = [
  {
    id: 'monthly-spend',
    title: 'Monthly spend',
    value: 'UGX 486.5M',
    subtitle: 'Monthly trend · all units',
    icon: LuWallet,
    iconClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
  {
    id: 'budget-used',
    title: 'Budget used',
    value: '76%',
    subtitle: 'View by department',
    icon: LuChartColumn,
    iconClass: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  },
  {
    id: 'supplier-score',
    title: 'Supplier score',
    value: '91 / 100',
    subtitle: 'Performance ranking',
    icon: LuCircleCheck,
    iconClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    id: 'assigned-actions',
    title: 'Assigned actions',
    value: '12',
    subtitle: 'Approvals and alerts',
    icon: LuClock3,
    iconClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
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

export function ExecutiveDashboardPage() {
  const [activeMonth, setActiveMonth] = useState<string | null>(null);

  return (
    <main className="space-y-6 p-4 text-content sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Executive overview
          </p>
          <h1 className="m-0 text-2xl font-bold">Procurement dashboard</h1>
          <p className="mb-0 mt-2 text-sm text-muted">
            Monitor spending, procurement health, and actions across the organization.
          </p>
        </div>
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Sample preview data
        </span>
      </header>

      <section
        aria-label="Executive procurement key performance indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpiMetrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.id}
              className="rounded-xl border border-line bg-panel p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">
                    {metric.title}
                  </p>
                  <p className="mb-1 mt-3 text-2xl font-bold">{metric.value}</p>
                  <p className="m-0 text-xs text-muted">{metric.subtitle}</p>
                </div>
                <span className={`rounded-lg p-2.5 ${metric.iconClass}`}>
                  <Icon size={20} aria-hidden="true" />
                </span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <article className="rounded-xl border border-line bg-panel p-5 shadow-sm xl:col-span-3">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Spend by month</h2>
              <p className="mb-0 mt-1 text-xs text-muted">
                Monthly spend across all units · November and December are projections
              </p>
            </div>
            <LuActivity className="text-muted" size={20} aria-hidden="true" />
          </div>

          <div className="overflow-x-auto">
            <div
              className="flex h-56 min-w-[560px] items-end justify-between gap-1 px-1 pt-8 sm:gap-2"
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
                        className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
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
                            ? 'bg-blue-800 group-hover:bg-blue-700 dark:bg-blue-500 dark:group-hover:bg-blue-400'
                            : 'bg-blue-500 group-hover:bg-blue-400 dark:bg-blue-400 dark:group-hover:bg-blue-300'
                          : 'bg-blue-600 group-hover:bg-blue-500 dark:bg-blue-500 dark:group-hover:bg-blue-400'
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
          <p className="mb-0 mt-5 border-t border-line pt-4 text-xs text-muted">
            Sample figures only; connect verified financial data before making decisions.
          </p>
        </article>

        <article className="rounded-xl border border-line bg-panel p-5 shadow-sm xl:col-span-2">
          <div className="mb-5">
            <h2 className="m-0 text-base font-semibold">Procurement health</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Performance indicators</p>
          </div>

          <div className="space-y-5">
            {healthMetrics.map((metric) => (
              <div key={metric.id}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm text-muted">{metric.label}</span>
                  <strong className="text-sm">{metric.percentage}%</strong>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  role="img"
                  aria-label={`${metric.label}: ${metric.percentage}%`}
                >
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${metric.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 p-5">
          <div>
            <h2 className="m-0 text-base font-semibold">Recent activity</h2>
            <p className="mb-0 mt-1 text-xs text-muted">
              Recent requests, purchase orders, budgets, and alerts
            </p>
          </div>
          <LuActivity className="text-muted" size={20} aria-hidden="true" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-y border-line bg-surface text-xs text-muted">
                <th scope="col" className="px-5 py-3 font-medium">Reference</th>
                <th scope="col" className="px-5 py-3 font-medium">Request / supplier</th>
                <th scope="col" className="px-5 py-3 font-medium">Owner</th>
                <th scope="col" className="px-5 py-3 font-medium">Amount</th>
                <th scope="col" className="px-5 py-3 font-medium">Status</th>
                <th scope="col" className="px-5 py-3 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {recentActivities.map((activity) => (
                <tr key={activity.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-5 py-3 font-semibold">{activity.reference}</td>
                  <td className="px-5 py-3">{activity.requestSupplier}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted">{activity.owner}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted">{activity.amount}</td>
                  <td className="px-5 py-3">
                    <span className="inline-flex rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium">
                      {activity.statusLabel}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted">{activity.updated}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="m-0 border-t border-line px-5 py-3 text-xs text-muted">
          Preview data is illustrative and is not connected to live procurement records.
        </p>
      </section>
    </main>
  );
}
