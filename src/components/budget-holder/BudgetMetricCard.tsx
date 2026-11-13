import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import '../../styles/budget-holder/metric-cards.css';

type Tone = 'blue' | 'green' | 'amber' | 'violet';

type Props = {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon: IconType;
  tone?: Tone;
};

export function BudgetMetricCard({ label, value, detail, icon: Icon, tone = 'blue' }: Props) {
  return (
    <article className={`budget-metric-card budget-metric-card--${tone}`}>
      <span className="budget-metric-card__label">{label}</span>
      <strong className="budget-metric-card__value">{value}</strong>
      {detail != null && <small className="budget-metric-card__detail">{detail}</small>}
      <span className="budget-metric-card__icon" aria-hidden="true"><Icon size={18} /></span>
    </article>
  );
}
