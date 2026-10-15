import type { IconType } from 'react-icons';

interface MetricCardProps {
  label: string;
  value: number;
  note: string;
  color: 'purple' | 'green' | 'yellow' | 'lavender';
  icon: IconType;
}

export function MetricCard({ label, value, note, color, icon: Icon }: MetricCardProps) {
  return (
    <article className={`stat metric-card ${color}`} title={note}>
      <span>{label}</span>
      <div className="dashboard-stat-value">
        <strong>{value}</strong>
        <span className="dashboard-stat-icon">
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <small>{note}</small>
    </article>
  );
}
