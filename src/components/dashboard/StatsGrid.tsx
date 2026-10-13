import type { DashboardData } from '../../types';

export function StatsGrid({ stats }: { stats: DashboardData['stats'] }) {
  return (
    <section
      className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-5"
      aria-label="Account statistics"
    >
      {[
        {
          label: 'Total users',
          value: stats.totalUsers,
          note: `Includes ${stats.inactiveUsers} inactive accounts`,
          color: 'purple',
        },
        {
          label: 'Active users',
          value: stats.activeUsers,
          note: 'Currently active accounts',
          color: 'green',
        },
        {
          label: 'Pending activation',
          value: stats.pendingActivation,
          note: 'Awaiting account activation',
          color: 'yellow',
        },
        {
          label: 'Configured roles',
          value: stats.configuredRoles,
          note: 'Role definitions in PMS',
          color: 'lavender',
        },
      ].map((s) => (
        <article className={`stat ${s.color}`} key={s.label}>
          <span>{s.label}</span>
          <strong>{s.value}</strong>
          <small>{s.note}</small>
        </article>
      ))}
    </section>
  );
}
