import type { FormEventHandler, ReactNode } from 'react';
export function DashboardFilters({
  children,
  error,
  onSubmit,
}: {
  children: ReactNode;
  error?: string;
  onSubmit?: FormEventHandler<HTMLFormElement>;
}) {
  const content = (
    <>
      <h2>Filter By</h2>
      <div className="dashboard-filter-controls">{children}</div>
      {error && (
        <p role="alert" className="api-error">
          {error}
        </p>
      )}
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
