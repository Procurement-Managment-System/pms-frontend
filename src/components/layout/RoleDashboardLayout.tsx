import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import { DashboardPageLayout } from './DashboardPageLayout.tsx';

export interface DashboardMetricItem {
  label: string;
  value: ReactNode;
  detail?: string;
  icon: IconType;
  tone?: 'green' | 'violet' | 'amber' | 'blue';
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
}: {
  eyebrow: string;
  title: string;
  description: string;
  metrics: DashboardMetricItem[];
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <DashboardPageLayout
      eyebrow={eyebrow}
      title={title}
      description={description}
      controls={actions}
      className={`shared-overview role-dashboard ${className}`}
    >
      {metrics.length > 0 && (
        <section
          className="overview-metrics grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          aria-label="Dashboard summary"
        >
          {metrics.map(({ icon: Icon, label, value, detail, tone = 'green', onClick }) => {
            const Element = onClick ? 'button' : 'div';
            return (
              <article key={label} className="rounded-xl border border-line bg-panel p-4 shadow-sm">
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
                      data-compact={
                        typeof value === 'string' && (value.length > 12 || /^(UGX|USh)\s/.test(value))
                      }
                      className="overview-metric-value mb-0 mt-1 text-2xl font-bold tracking-tight text-content"
                    >
                      {value}
                    </p>
                    {detail && <p className="overview-metric-detail mb-0 mt-1 text-[11px] text-muted">{detail}</p>}
                  </div>
                </Element>
              </article>
            );
          })}
        </section>
      )}
      {children}
    </DashboardPageLayout>
  );
}
