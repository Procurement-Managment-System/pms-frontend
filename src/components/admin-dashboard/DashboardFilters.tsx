import type { ReactNode } from 'react';
import { DashboardFeedback } from './DashboardFeedback.tsx';
import { LuRotateCcw } from 'react-icons/lu';
export function DashboardFilters({
  children,
  error,
  notice,
  onReset,
  fitWithinCard = false,
  title = 'Filter By',
}: {
  children: ReactNode;
  error?: string;
  notice?: ReactNode;
  onReset?: () => void;
  fitWithinCard?: boolean;
  title?: string;
}) {
  const content = (
    <>
      <div className="dashboard-filter-heading">
        <h2>{title}</h2>
        {error ? <DashboardFeedback message={error} /> : notice}
      </div>
      <div className="dashboard-filter-controls">
        {children}
        {onReset && (
          <button
            type="button"
            className="dashboard-reset"
            aria-label="Reset dashboard filters"
            onClick={onReset}
          >
            <LuRotateCcw size={12} aria-hidden="true" />
          </button>
        )}
      </div>
    </>
  );
  return (
    <section
      className={`dashboard-filters ${fitWithinCard ? 'dashboard-filters--fit' : ''}`}
      aria-label="Dashboard filters"
    >
      {content}
    </section>
  );
}
