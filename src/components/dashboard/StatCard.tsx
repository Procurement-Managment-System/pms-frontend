import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';

export type StatTone = 'green' | 'violet' | 'amber' | 'blue' | 'red';
export type TintedStatColour = 'purple' | 'green' | 'yellow' | 'lavender';

interface StatCardBase {
  label: string;
  value: ReactNode;
  icon: IconType;
}

/** Role overview look (template B): neutral card, coloured icon tile, optional click-through. */
export interface PlainStatCardProps extends StatCardBase {
  look?: 'plain';
  detail?: string;
  tone?: StatTone;
  onClick?: () => void;
}

/** Workspace look (template A): tinted card with the icon beside the value. */
export interface TintedStatCardProps extends StatCardBase {
  look: 'tinted';
  detail: string;
  colour: TintedStatColour;
}

export type StatCardProps = PlainStatCardProps | TintedStatCardProps;

/** A single summary figure on a dashboard, in either dashboard template's look. */
export function StatCard(props: StatCardProps) {
  const { label, value, icon: Icon } = props;
  if (props.look === 'tinted') {
    return (
      <article className={`stat metric-card ${props.colour}`} title={props.detail}>
        <span>{label}</span>
        <div className="dashboard-stat-value">
          <strong>{value}</strong>
          <span className="dashboard-stat-icon">
            <Icon size={18} aria-hidden="true" />
          </span>
        </div>
        <small>{props.detail}</small>
      </article>
    );
  }
  const { detail, tone = 'green', onClick } = props;
  const Element = onClick ? 'button' : 'div';
  return (
    <article className={`semantic-metric-card semantic-metric-card--${tone} rounded-xl border border-line bg-panel p-4 shadow-sm`}>
      <Element
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        className="overview-metric-content flex w-full items-center gap-3 text-left"
      >
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-xl role-dashboard-icon role-dashboard-icon--${tone}`}
        >
          <Icon size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="overview-metric-label m-0 text-xs font-medium text-muted">{label}</p>
          <p
            data-compact={typeof value === 'string' && (value.length > 12 || /^UGX\s/.test(value))}
            className="overview-metric-value mb-0 mt-1 text-2xl font-bold tracking-tight text-content"
          >
            {value}
          </p>
          {detail && (
            <p className="overview-metric-detail mb-0 mt-1 text-[11px] text-muted">{detail}</p>
          )}
        </div>
      </Element>
    </article>
  );
}
