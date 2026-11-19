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
        <PageHeader
          eyebrow={eyebrow}
          title={title}
          description={description}
          actions={controls || defaultAction}
        />
      )}
      {children}
    </section>
  );
}
