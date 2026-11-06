import type { FormEventHandler, ReactNode } from 'react';
import { DashboardFeedback } from './DashboardFeedback.tsx';
export function DashboardFilters({
  children,
  error,
  onSubmit,
  notice,
}: {
  children: ReactNode;
  error?: string;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  notice?: ReactNode;
}) {
  const content = (
    <>
      <div className="dashboard-filter-heading">
        <h2>Filter By</h2>
        {error ? <DashboardFeedback message={error} /> : notice}
      </div>
      <div className="dashboard-filter-controls">{children}</div>
    </>
  );
  return onSubmit ? (
    <form className="dashboard-filters" aria-label="Dashboard filters" onSubmit={onSubmit}>
      {content}
    </form>
  ) : (
    <section className="dashboard-filters" aria-label="Dashboard filters">
      {content}
    </section>
  );
}
