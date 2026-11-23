import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  tone: 'success' | 'warning' | 'gold' | 'danger';
  segments: number;
  filledSegments?: number;
  description: string;
}

/** Shared lower-right detail row; callers provide values, never row geometry. */
export function DashboardDetailRow({
  label,
  value,
  tone,
  segments,
  filledSegments = segments,
  description,
}: Props) {
  return (
    <div className={`dashboard-detail-row dashboard-detail-row--${tone}`}>
      <div className="dashboard-detail-heading">
        <strong>{label}</strong>
        <span>{value}</span>
      </div>
      <div className="dashboard-detail-segments" aria-label={description}>
        {Array.from({ length: segments }, (_, index) => (
          <i key={index} className={index < filledSegments ? 'is-filled' : ''} />
        ))}
      </div>
    </div>
  );
}
