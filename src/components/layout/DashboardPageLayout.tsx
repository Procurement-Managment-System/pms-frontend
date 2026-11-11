import { useContext, type ReactNode } from 'react';
import { OperationalPageAction } from './OperationalPageActionContext.ts';

interface DashboardPageLayoutProps {
  eyebrow: ReactNode;
  title: string;
  description: string;
  controls?: ReactNode;
  children: ReactNode;
  className?: string;
  showHeader?: boolean;
}

/** Shared page frame for role dashboards, keeping headers and content spacing consistent. */
export function DashboardPageLayout({
  eyebrow,
  title,
  description,
  controls,
  children,
  className = '',
  showHeader = true,
}: DashboardPageLayoutProps) {
  const defaultAction = useContext(OperationalPageAction);
  return (
    <section
      className={`workspace-dashboard mx-auto w-full min-w-0 max-w-[1500px] space-y-5 p-4 text-content sm:p-6 ${className}`}
    >
      {showHeader && (
        <header className="workspace-dashboard-header flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">{eyebrow}</p>
            <h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
            {description && <p className="mb-0 mt-2 max-w-2xl text-sm text-muted">{description}</p>}
          </div>
          {(controls || defaultAction) && (
            <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
              {controls || defaultAction}
            </div>
          )}
        </header>
      )}
      {children}
    </section>
  );
}
