import { useContext, type ReactNode } from 'react';
import { OperationalPageAction } from '../../components/layout/OperationalPageActionContext.ts';
import { PageHeader, type PageHeaderProps } from '../../components/page/PageHeader.tsx';
import { cx } from '../../lib/cx.ts';

/** Shared dashboard typography, spacing and single page header. Own no business state. */
export function DashboardFrame({
  children,
  className,
  ...header
}: PageHeaderProps & { children: ReactNode }) {
  const defaultAction = useContext(OperationalPageAction);
  return (
    <section className={cx('gh-design gh-dashboard-frame', className)} aria-label={header.title}>
      <PageHeader {...header} actions={header.actions ?? defaultAction} />
      {children}
    </section>
  );
}
