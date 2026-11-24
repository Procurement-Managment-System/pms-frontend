import type { IconType } from 'react-icons';
import { DashboardMetricCard } from '../dashboard/DashboardMetricCard.tsx';
export interface DashboardMetric {
  label: string;
  value: string | number;
  icon: IconType;
  color?: string;
  note?: string;
}
export function DashboardStats({
  cards,
  presentation = 'legacy',
}: {
  cards: DashboardMetric[];
  presentation?: 'legacy' | 'reference';
}) {
  if (cards.length !== 4) {
    throw new Error('The shared dashboard requires exactly four statistic cards.');
  }
  const colors = ['purple', 'green', 'yellow', 'lavender'] as const;
  if (presentation === 'reference') {
    const tones = ['brand', 'success', 'warning', 'danger'] as const;
    return (
      <section className="dashboard-stats" aria-label="Dashboard statistics">
        {cards.map((card, index) => (
          <DashboardMetricCard
            key={card.label}
            label={card.label}
            value={card.value}
            icon={card.icon}
            tone={tones[index]}
          />
        ))}
      </section>
    );
  }
  return (
    <section className="dashboard-stats" aria-label="Dashboard statistics">
      {cards.map(({ icon: Icon, ...card }, index) => (
        <article className={`stat metric-card ${colors[index]}`} title={card.note} key={card.label}>
          <span>{card.label}</span>
          <div className="dashboard-stat-value">
            <strong aria-live="polite">{card.value}</strong>
            <span className="dashboard-stat-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
          </div>
          {card.note && <small>{card.note}</small>}
        </article>
      ))}
    </section>
  );
}
