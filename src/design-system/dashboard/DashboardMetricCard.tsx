import type { IconType } from 'react-icons';

export type DashboardMetricTone = 'brand' | 'success' | 'warning' | 'danger';

/** Compact dashboard KPI tile with a semantic colour and a real, labelled icon. */
export function DashboardMetricCard({
  label,
  value,
  icon: Icon,
  tone,
  detail,
  valuePrefix,
}: {
  label: string;
  value: string | number;
  icon: IconType;
  tone: DashboardMetricTone;
  detail?: string;
  valuePrefix?: string;
}) {
  return (
    <article className={`dashboard-metric-card dashboard-metric-card--${tone} semantic-metric-card semantic-metric-card--${tone}`}>
      <span className="dashboard-metric-card__icon">
        <Icon size={19} aria-hidden="true" />
      </span>
      <span className="dashboard-metric-card__body">
        <span>{label}</span>
        <span className="dashboard-metric-card__value">
          <strong aria-live="polite">
            {valuePrefix && (
              <span className="dashboard-metric-card__prefix">
                {valuePrefix}
                {'\u00a0'}
              </span>
            )}
            {value}
          </strong>
          {detail && <small>{detail}</small>}
        </span>
      </span>
    </article>
  );
}
