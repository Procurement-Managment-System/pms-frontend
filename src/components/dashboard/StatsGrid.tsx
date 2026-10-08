import { ShieldCheck, UserCheck, Clock3, Users } from 'lucide-react';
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
          icon: Users,
        },
        {
          label: 'Active users',
          value: stats.activeUsers,
          note: 'Currently active accounts',
          color: 'green',
          icon: UserCheck,
        },
        {
          label: 'Pending activation',
          value: stats.pendingActivation,
          note: 'Awaiting account activation',
          color: 'yellow',
          icon: Clock3,
        },
        {
          label: 'Configured roles',
          value: stats.configuredRoles,
          note: 'Role definitions in PMS',
          color: 'lavender',
          icon: ShieldCheck,
        },
      ].map((s) => (
        <article className={`stat ${s.color}`} key={s.label}>
          <span className="flex items-center justify-between gap-2">
            {s.label}
            <s.icon
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-subtle"
            />
          </span>
          <strong>{s.value}</strong>
          <small>{s.note}</small>
        </article>
      ))}
    </section>
  );
}
