import { LuCircleCheck, LuClock3, LuUsers } from 'react-icons/lu';
import type { DashboardData } from '../../../types';
import { MetricCard } from '../../../components/ui/MetricCard';

export function StatsGrid({ stats }: { stats: DashboardData['stats'] }) {
  const cards = [
    {
      label: 'Total users',
      value: stats.totalUsers,
      note: `Includes ${stats.inactiveUsers} inactive accounts`,
      color: 'purple' as const,
      icon: LuUsers,
    },
    {
      label: 'Active users',
      value: stats.activeUsers,
      note: 'Currently active accounts',
      color: 'green' as const,
      icon: LuCircleCheck,
    },
    {
      label: 'Pending activation',
      value: stats.pendingActivation,
      note: 'Awaiting account activation',
      color: 'yellow' as const,
      icon: LuClock3,
    },
    {
      label: 'Inactive users',
      value: stats.inactiveUsers,
      note: 'Currently inactive accounts',
      color: 'lavender' as const,
      icon: LuUsers,
    },
  ];
  return (
    <section className="dashboard-stats" aria-label="Account statistics">
      {cards.map((card) => (
        <MetricCard key={card.label} {...card} />
      ))}
    </section>
  );
}
