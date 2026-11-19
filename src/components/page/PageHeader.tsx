import type { ReactNode } from 'react';
import { LuArrowLeft } from 'react-icons/lu';
import { cx } from '../../lib/cx.ts';

export interface PageHeaderProps {
  /** Small line above the title, usually the breadcrumb ("Home / Procurement / Purchase orders"). */
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  /** Buttons on the right (the page's main actions). */
  actions?: ReactNode;
  /** A "back to the list" link above the title. */
  back?: { label: string; onClick: () => void };
  className?: string;
}

/** The top of a page: breadcrumb, title, one-line description and the page's actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cx(
        'workspace-dashboard-header flex flex-col justify-between gap-4 lg:flex-row lg:items-end',
        className,
      )}
    >
      <div className="min-w-0">
        {back && (
          <button
            type="button"
            onClick={back.onClick}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-content"
          >
            <LuArrowLeft aria-hidden="true" /> {back.label}
          </button>
        )}
        {eyebrow && <p className="mb-1 text-xs font-semibold text-muted">{eyebrow}</p>}
        <h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mb-0 mt-2 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">{actions}</div>
      )}
    </header>
  );
}
