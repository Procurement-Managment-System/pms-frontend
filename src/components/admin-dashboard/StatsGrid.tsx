import { LuCircleCheck, LuClock3, LuUsers } from 'react-icons/lu';
import type { DashboardData } from '../../types';
import { StatCard } from '../dashboard/index.ts';

export function StatsGrid({ stats }: { stats: DashboardData['stats'] }) {
  const cards = [
    {
      label: 'Total users',
      value: stats.totalUsers,
      detail: `Includes ${stats.inactiveUsers} inactive accounts`,
      colour: 'purple' as const,
      icon: LuUsers,
    },
    {
      label: 'Active users',
      value: stats.activeUsers,
      detail: 'Currently active accounts',
      colour: 'green' as const,
      icon: LuCircleCheck,
    },
    {
      label: 'Pending activation',
      value: stats.pendingActivation,
      detail: 'Awaiting account activation',
      colour: 'yellow' as const,
      icon: LuClock3,
    },
    {
      label: 'Inactive users',
      value: stats.inactiveUsers,
      detail: 'Currently inactive accounts',
      colour: 'lavender' as const,
      icon: LuUsers,
    },
  ];
  return (
    <section className="dashboard-stats" aria-label="Account statistics">
      {cards.map((card) => (
        <StatCard key={card.label} look="tinted" {...card} />
      ))}
    </section>
  );
}
