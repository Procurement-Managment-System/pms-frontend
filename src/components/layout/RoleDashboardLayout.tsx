import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import { DashboardPageLayout } from './DashboardPageLayout.tsx';
import { StatCard, type StatTone } from '../dashboard/index.ts';

export interface DashboardMetricItem {
  label: string;
  value: ReactNode;
  detail?: string;
  icon: IconType;
  tone?: StatTone;
  onClick?: () => void;
}

/** Shared, role-neutral dashboard frame. Roles provide their own metrics and panels. */
export function RoleDashboardLayout({
  eyebrow,
  title,
  description,
  metrics,
  actions,
  children,
  className = '',
  showHeader = true,
}: {
  eyebrow: string;
  title: string;
  description: string;
  metrics: DashboardMetricItem[];
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  showHeader?: boolean;
}) {
  return (
    <DashboardPageLayout
      eyebrow={eyebrow}
      title={title}
      description={description}
      controls={actions}
      className={`shared-overview role-dashboard ${className}`}
      showHeader={showHeader}
    >
      {metrics.length > 0 && (
        <section
          className="overview-metrics grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          aria-label="Dashboard summary"
        >
          {metrics.map((metric) => (
            <StatCard key={metric.label} {...metric} />
          ))}
        </section>
      )}
      {children}
    </DashboardPageLayout>
  );
}
