import type { FormEventHandler, ReactNode } from 'react';
export function DashboardFilters({
  children,
  error,
  onSubmit,
  className,
}: {
  children: ReactNode;
  error?: string;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  className?: string;
}) {
  const classes = ['dashboard-filters', className].filter(Boolean).join(' ');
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
    <form className={classes} aria-label="Dashboard filters" onSubmit={onSubmit}>
      {content}
    </form>
  ) : (
    <section className={classes} aria-label="Dashboard filters">
      {content}
    </section>
  );
}
