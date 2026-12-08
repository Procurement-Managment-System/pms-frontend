import { useContext, type ReactNode } from 'react';
import { OperationalPageAction } from './OperationalPageActionContext.ts';
import { PageHeader } from '../page/PageHeader.tsx';

interface DashboardPageLayoutProps {
  eyebrow: ReactNode;
  title: string;
  description: string;
  controls?: ReactNode;
  children: ReactNode;
  className?: string;
  showHeader?: boolean;
  /** Keep the header's buttons but drop the title and description (e.g. when a tab names the page). */
  hideTitle?: boolean;
  /** A "back to the list" link above the title. */
  back?: { label: string; onClick: () => void };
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
  hideTitle = false,
  back,
}: DashboardPageLayoutProps) {
  const defaultAction = useContext(OperationalPageAction);
  return (
    <section
      className={`workspace-dashboard mx-auto w-full min-w-0 max-w-[1500px] space-y-5 p-4 text-content sm:p-6 ${className}`}
    >
      {showHeader && hideTitle && (controls || defaultAction) && (
        <div className="flex flex-wrap items-center justify-end gap-2">{controls || defaultAction}</div>
      )}
      {showHeader && !hideTitle && (
        <PageHeader
          eyebrow={eyebrow}
          title={title}
          description={description}
          actions={controls || defaultAction}
          back={back}
        />
      )}
      {children}
    </section>
  );
}
