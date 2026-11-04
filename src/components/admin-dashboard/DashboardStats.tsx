import type { IconType } from 'react-icons';
export interface DashboardMetric {
  label: string;
  value: string | number;
  icon: IconType;
  color: string;
  note?: string;
}
export function DashboardStats({ cards }: { cards: DashboardMetric[] }) {
  return (
    <section
      className="dashboard-stats"
      aria-label="Dashboard statistics"
      style={{ '--dashboard-metric-count': cards.length } as React.CSSProperties}
    >
      {cards.map(({ icon: Icon, ...card }) => (
        <article className={`stat metric-card ${card.color}`} title={card.note} key={card.label}>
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
