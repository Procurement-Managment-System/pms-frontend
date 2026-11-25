import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import { LuLock, LuTriangleAlert } from 'react-icons/lu';
import {
  Badge,
  DashboardFrame,
  DashboardMetricCard,
  type PageHeaderProps,
} from '../../design-system/index.ts';
import { DataTable, type DataTableProps } from '../../components/data/index.ts';
import { formatCount } from './auditorHelpers.ts';
import '../../styles/auditor/auditor.css';
import '../../design-system/data/listTable.css';

/** Shown on every auditor page: procurement records cannot be changed from this workspace. */
export function ReadOnlyBadge() {
  return (
    <Badge tone="info" icon={<LuLock aria-hidden="true" />} className="auditor-read-only">
      Records are read-only
    </Badge>
  );
}

/** The auditor page frame: one h1, the workspace eyebrow and the read-only notice. */
export function AuditorFrame({
  children,
  actions,
  eyebrow = 'Audit workspace',
  className = '',
  ...header
}: PageHeaderProps & { children: ReactNode }) {
  return (
    <DashboardFrame
      {...header}
      eyebrow={header.back ? undefined : eyebrow}
      className={`auditor-page ${className}`}
      actions={
        <>
          <ReadOnlyBadge />
          {actions}
        </>
      }
    >
      {children}
    </DashboardFrame>
  );
}

export interface AuditMetric {
  label: string;
  value: string | number;
  detail?: string;
  icon: IconType;
}

const METRIC_TONES = ['brand', 'success', 'warning', 'danger'] as const;

/** Four summary tiles in the approved purple, green, gold and red order. */
export function AuditMetrics({ items, label }: { items: AuditMetric[]; label: string }) {
  return (
    <section className="auditor-metrics" aria-label={label}>
      {items.map((item, index) => (
        <DashboardMetricCard
          key={item.label}
          label={item.label}
          value={item.value}
          detail={item.detail}
          icon={item.icon}
          tone={METRIC_TONES[index % METRIC_TONES.length]}
        />
      ))}
    </section>
  );
}

/** A warning above page content, e.g. when part of the page could not be loaded. */
export function AuditNotice({
  children,
  tone = 'warning',
}: {
  children: ReactNode;
  tone?: 'warning' | 'danger' | 'info';
}) {
  return (
    <div
      role={tone === 'info' ? 'status' : 'alert'}
      className={`auditor-notice auditor-notice--${tone}`}
    >
      <LuTriangleAlert aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

/** Section tabs that switch what one page lists (same look as the other role workspaces). */
export function AuditTabs<T extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string; count?: number | null }[];
}) {
  return (
    <nav className="flex flex-wrap border-b border-line" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-current={value === item.value ? 'page' : undefined}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${value === item.value ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`}
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count != null && (
            <span
              className={`rounded-pill px-2 text-xs ${value === item.value ? 'bg-accent-soft text-accent-ink' : 'bg-table text-muted'}`}
            >
              {formatCount(item.count)}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

/**
 * A list panel whose rows are paged by the server: heading with a count, toolbar, rows and
 * page controls. Same classes as the shared ListTable so it looks identical.
 */
export function ServerListTable<Row>({
  title,
  countLabel,
  toolbar,
  page,
  pageSize,
  count,
  onPageChange,
  footerNote,
  ...table
}: Omit<DataTableProps<Row>, 'framed' | 'pagination' | 'summary' | 'toolbar' | 'className'> & {
  title: string;
  countLabel: string;
  toolbar?: ReactNode;
  page: number;
  pageSize: number;
  count: number;
  onPageChange: (page: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const start = (page - 1) * pageSize;
  return (
    <section className="list-table-panel" aria-label={title}>
      <div className="list-table-heading">
        <h2>{title}</h2>
        <span className="text-xs text-muted">{table.loading ? 'Loading…' : countLabel}</span>
      </div>
      {toolbar}
      <DataTable
        {...table}
        className="list-table-data"
        framed={false}
        footerNote={footerNote}
        summary={
          !table.loading && !table.error
            ? `Showing ${count ? start + 1 : 0}–${Math.min(start + table.rows.length, count)} of ${formatCount(count)}`
            : undefined
        }
        pagination={
          !table.loading && !table.error && pageCount > 1
            ? { page, pageCount, onPageChange }
            : undefined
        }
      />
    </section>
  );
}
