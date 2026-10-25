import {
  LuActivity,
  LuArrowRight,
  LuChartColumn,
  LuCircleCheck,
  LuClock3,
  LuWallet,
} from 'react-icons/lu';

const metrics = [
  {
    label: 'Total procurement spend',
    value: 'UGX 2.48B',
    detail: 'This financial year',
    icon: LuWallet,
    accent: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
  {
    label: 'Requests approved',
    value: '142',
    detail: 'Across all departments',
    icon: LuCircleCheck,
    accent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    label: 'Awaiting approval',
    value: '38',
    detail: 'Require a decision',
    icon: LuClock3,
    accent: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  {
    label: 'Budget utilized',
    value: '68%',
    detail: 'Of allocated budget',
    icon: LuChartColumn,
    accent: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  },
];

const monthlySpend = [
  { month: 'May', amount: 'UGX 180M', width: 48 },
  { month: 'Jun', amount: 'UGX 225M', width: 60 },
  { month: 'Jul', amount: 'UGX 195M', width: 52 },
  { month: 'Aug', amount: 'UGX 290M', width: 78 },
  { month: 'Sep', amount: 'UGX 245M', width: 66 },
  { month: 'Oct', amount: 'UGX 320M', width: 86 },
];

const departments = [
  { name: 'Information Technology', budget: 'UGX 850M', spent: 'UGX 612M', usage: 72 },
  { name: 'Facilities', budget: 'UGX 620M', spent: 'UGX 384M', usage: 62 },
  { name: 'Academic Affairs', budget: 'UGX 540M', spent: 'UGX 351M', usage: 65 },
  { name: 'Finance', budget: 'UGX 310M', spent: 'UGX 186M', usage: 60 },
];

const recentActivity = [
  { title: 'Laptop procurement approved', department: 'Information Technology', time: 'Today' },
  { title: 'Office supplies request submitted', department: 'Facilities', time: 'Yesterday' },
  { title: 'Network equipment awaiting review', department: 'Information Technology', time: '2 days ago' },
];

export function ExecutiveDashboardPage() {
  return (
    <main className="space-y-6 p-4 text-content sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Executive overview
          </p>
          <h1 className="m-0 text-2xl font-bold">Procurement dashboard</h1>
          <p className="mt-2 text-sm text-muted">
            A high-level view of spending, approvals, and departmental budgets.
          </p>
        </div>

        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Sample preview data
        </span>
      </header>

      <section
        aria-label="Procurement key performance indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.label}
              className="rounded-xl border border-line bg-panel p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-sm font-medium text-muted">{metric.label}</p>
                  <p className="mb-1 mt-3 text-2xl font-bold">{metric.value}</p>
                  <p className="m-0 text-xs text-muted">{metric.detail}</p>
                </div>
                <span className={`rounded-lg p-2.5 ${metric.accent}`}>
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
              <h2 className="m-0 text-base font-semibold">Monthly procurement spend</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Spend over the last six months</p>
            </div>
            <LuActivity className="text-muted" size={20} aria-hidden="true" />
          </div>

          <div className="space-y-4">
            {monthlySpend.map((item) => (
              <div
                key={item.month}
                className="grid grid-cols-[2.5rem_minmax(0,1fr)_6.5rem] items-center gap-3"
              >
                <span className="text-xs text-muted">{item.month}</span>
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  role="img"
                  aria-label={`${item.month}: ${item.amount}`}
                >
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${item.width}%` }}
                  />
                </div>
                <span className="text-right text-xs font-medium">{item.amount}</span>
              </div>
            ))}
          </div>

          <p className="mb-0 mt-5 border-t border-line pt-4 text-xs text-muted">
            Monthly values are illustrative and are not live financial records.
          </p>
        </article>

        <article className="rounded-xl border border-line bg-panel p-5 shadow-sm xl:col-span-2">
          <div className="mb-5">
            <h2 className="m-0 text-base font-semibold">Budget overview</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Overall allocation utilization</p>
          </div>

          <div className="mb-5 rounded-lg bg-surface p-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="m-0 text-xs text-muted">Utilized</p>
                <p className="mb-0 mt-1 text-3xl font-bold">68%</p>
              </div>
              <p className="m-0 text-right text-xs text-muted">UGX 2.48B spent<br />of UGX 3.65B</p>
            </div>
            <div
              className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="img"
              aria-label="68 percent of the budget utilized"
            >
              <div className="h-full rounded-full bg-emerald-600" style={{ width: '68%' }} />
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Remaining budget</span>
              <strong>UGX 1.17B</strong>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Departments tracked</span>
              <strong>12</strong>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Approval rate</span>
              <strong>91%</strong>
            </div>
          </div>
        </article>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <article className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm xl:col-span-3">
          <div className="flex items-start justify-between gap-3 p-5">
            <div>
              <h2 className="m-0 text-base font-semibold">Department budgets</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Sample allocation and spending by department</p>
            </div>
            <LuChartColumn className="text-muted" size={20} aria-hidden="true" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-surface text-xs text-muted">
                  <th className="px-5 py-3 font-medium">Department</th>
                  <th className="px-5 py-3 font-medium">Budget</th>
                  <th className="px-5 py-3 font-medium">Spent</th>
                  <th className="px-5 py-3 font-medium">Utilized</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((department) => (
                  <tr key={department.name} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 font-medium">{department.name}</td>
                    <td className="px-5 py-3 text-muted">{department.budget}</td>
                    <td className="px-5 py-3 text-muted">{department.spent}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${department.usage}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted">{department.usage}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="rounded-xl border border-line bg-panel p-5 shadow-sm xl:col-span-2">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Recent activity</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Latest procurement updates</p>
            </div>
            <LuArrowRight className="text-muted" size={20} aria-hidden="true" />
          </div>

          <ul className="m-0 list-none space-y-4 p-0">
            {recentActivity.map((activity) => (
              <li key={activity.title} className="flex gap-3">
                <span className="mt-0.5 rounded-full bg-blue-50 p-2 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  <LuCircleCheck size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-sm font-medium">{activity.title}</p>
                  <p className="mb-0 mt-1 text-xs text-muted">
                    {activity.department} · {activity.time}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
        Preview only: these example figures are hard-coded for layout demonstration. Connect the
        dashboard to verified procurement and finance data before using it for decisions.
      </p>
    </main>
  );
}