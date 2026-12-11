import { isValidElement, useState, type Key, type ReactNode } from 'react';
import { Button, Checkbox, EmptyState, Skeleton } from '../ui/index.ts';
import { cx } from '../../lib/cx.ts';
import { Pagination } from './Pagination.tsx';
import './dataTable.css';

export interface DataTableColumn<Row> {
  key: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  /** Right-align numbers and amounts. */
  align?: 'start' | 'end';
  /** Extra classes on this column's cells, e.g. `whitespace-nowrap`. */
  className?: string;
  /** Hide a less important column on narrower screens, so the actions stay in view. */
  hideBelow?: 'md' | 'lg' | 'xl' | '2xl';
}

// Full class names, so Tailwind can find them.
const hidden = {
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
  '2xl': 'hidden 2xl:table-cell',
} as const;
const visibility = (column: { hideBelow?: keyof typeof hidden }) =>
  column.hideBelow ? hidden[column.hideBelow] : undefined;

export interface DataTableProps<Row> {
  /** Names the table for screen readers ("Purchase orders"). */
  label: string;
  /** Optional visible heading for a standalone table panel. */
  title?: ReactNode;
  /** Optional record count shown beside the heading. */
  countLabel?: ReactNode;
  columns: DataTableColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => Key;
  /** Search and filters, shown above the table inside the same card. */
  toolbar?: ReactNode;
  loading?: boolean;
  /** When set, the table shows this message and a Try again button instead of rows. */
  error?: string | null;
  onRetry?: () => void;
  /** What to say when there are no rows. */
  empty?: { title: string; description?: ReactNode; action?: ReactNode };
  /** Left side of the footer, usually "Showing 1–10 of 42 purchase orders". */
  summary?: ReactNode;
  /** Right side of the footer when there is no pagination, e.g. a note. */
  footerNote?: ReactNode;
  pagination?: { page: number; pageCount: number; onPageChange: (page: number) => void };
  /** Row selection with a checkbox column. */
  selection?: {
    selected: Key[];
    onChange: (selected: Key[]) => void;
    /** Accessible name of one row's checkbox ("Select PR-0012"). */
    rowLabel: (row: Row) => string;
  };
  /**
   * Total lines under the rows, e.g. "Total, Finance". The label fills the columns before the
   * first column that has a value; `values` is keyed by column key.
   */
  totals?: { key: Key; label: ReactNode; values: Partial<Record<string, ReactNode>> }[];
  /**
   * Clickable rows for a list beside a detail panel: clicking a row, or pressing Enter or Space
   * on it, calls onActivate, and the row whose key is activeKey is highlighted.
   */
  activeRow?: { activeKey: Key | null | undefined; onActivate: (row: Row) => void };
  /**
   * Minimum table width as a Tailwind class (default `min-w-160`, 640px). Below it the table
   * scrolls sideways instead of squeezing its columns.
   */
  minWidthClass?: string;
  /** false: no card around the table, for a table inside a DashboardPanel. */
  framed?: boolean;
  className?: string;
}

const cellPadding = 'px-3 py-2.5';
const DEFAULT_PAGE_SIZE = 20;

function cellText(value: ReactNode): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint')
    return String(value);
  if (Array.isArray(value)) return value.map(cellText).filter(Boolean).join(' ');
  if (isValidElement<{ children?: ReactNode }>(value)) return cellText(value.props.children);
  return '';
}

/**
 * A table in a card: optional toolbar, the rows, and a footer with a summary and pages.
 * Loading, error and empty states are built in, so pages only describe their columns.
 */
export function DataTable<Row>({
  label,
  title,
  countLabel,
  columns,
  rows,
  rowKey,
  toolbar,
  loading = false,
  error,
  onRetry,
  empty = { title: 'Nothing to show' },
  summary,
  footerNote,
  pagination,
  selection,
  activeRow,
  totals,
  minWidthClass = 'min-w-160',
  framed = true,
  className,
}: DataTableProps<Row>) {
  const [uncontrolledNavigation, setUncontrolledNavigation] = useState<{ rows: Row[]; page: number }>(
    () => ({ rows, page: 1 }),
  );
  const uncontrolledPageCount = Math.max(1, Math.ceil(rows.length / DEFAULT_PAGE_SIZE));
  const useDefaultPagination = !pagination && !loading && !error && rows.length > DEFAULT_PAGE_SIZE;
  const page = Math.min(uncontrolledNavigation.rows === rows ? uncontrolledNavigation.page : 1, uncontrolledPageCount);
  const visibleRows = useDefaultPagination
    ? rows.slice((page - 1) * DEFAULT_PAGE_SIZE, page * DEFAULT_PAGE_SIZE)
    : rows;
  const activePagination = pagination ?? (useDefaultPagination ? {
    page,
    pageCount: uncontrolledPageCount,
    onPageChange: (nextPage: number) => setUncontrolledNavigation({ rows, page: nextPage }),
  } : undefined);
  const activeSummary = useDefaultPagination
    ? `Showing ${(page - 1) * DEFAULT_PAGE_SIZE + 1}–${Math.min(page * DEFAULT_PAGE_SIZE, rows.length)} of ${rows.length}`
    : summary;

  // The checkbox column only appears when there are rows to select.
  const selecting = selection && !loading && !error && visibleRows.length > 0 ? selection : undefined;
  const span = columns.length + (selecting ? 1 : 0);
  const keys = visibleRows.map(rowKey);
  const selectedHere = selection ? keys.filter((key) => selection.selected.includes(key)) : [];
  const allSelected = keys.length > 0 && selectedHere.length === keys.length;
  const toggleAll = () =>
    selection?.onChange(
      allSelected
        ? selection.selected.filter((key) => !keys.includes(key))
        : [...new Set([...selection.selected, ...keys])],
    );
  const toggle = (key: Key) =>
    selection?.onChange(
      selection.selected.includes(key)
        ? selection.selected.filter((item) => item !== key)
        : [...selection.selected, key],
    );

  let body: ReactNode;
  if (loading) {
    body = Array.from({ length: 3 }, (_, index) => (
      <tr key={index} className="border-t border-line">
        <td colSpan={span} className={cellPadding}>
          <Skeleton />
        </td>
      </tr>
    ));
  } else if (error) {
    body = (
      <tr>
        <td colSpan={span}>
          <div
            role="alert"
            className={cx(
              'flex flex-col items-center gap-3 px-6 text-center',
              framed ? 'py-10' : 'py-6',
            )}
          >
            <p className="m-0 text-sm text-danger-text">{error}</p>
            {onRetry && (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Try again
              </Button>
            )}
          </div>
        </td>
      </tr>
    );
  } else if (!visibleRows.length) {
    body = (
      <tr>
        <td colSpan={span}>
          {empty.description || empty.action ? (
            <EmptyState
              title={empty.title}
              description={empty.description}
              action={empty.action}
              className={framed ? undefined : 'py-6'}
            />
          ) : (
            <p className="data-table-empty-message m-0 px-6 py-8 text-center text-sm text-muted">
              {empty.title}
            </p>
          )}
        </td>
      </tr>
    );
  } else {
    body = visibleRows.map((row) => {
      const key = rowKey(row);
      const active = activeRow ? activeRow.activeKey === key : false;
      const selected = (selection?.selected.includes(key) ?? false) || active;
      const activate = activeRow ? () => activeRow.onActivate(row) : undefined;
      return (
        <tr
          key={key}
          aria-selected={selection || activeRow ? selected : undefined}
          tabIndex={activate ? 0 : undefined}
          onClick={activate}
          onKeyDown={
            activate
              ? (event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    activate();
                  }
                }
              : undefined
          }
          className={cx(
            'border-t border-line',
            activate && 'cursor-pointer hover:bg-surface',
            selected && 'bg-table',
          )}
        >
          {selecting && (
            <td className={cx(cellPadding, 'w-10')}>
              <Checkbox
                aria-label={selecting.rowLabel(row)}
                checked={selected}
                onChange={() => toggle(key)}
              />
            </td>
          )}
          {columns.map((column) => {
            const content = column.cell(row);
            const fullText = cellText(content).trim();
            return (
              <td
                key={column.key}
                title={fullText || undefined}
                className={cx(
                  cellPadding,
                  column.align === 'start' && 'text-left',
                  column.align === 'end' && 'text-right',
                  visibility(column),
                  column.className,
                )}
              >
                {content}
              </td>
            );
          })}
        </tr>
      );
    });
  }

  return (
    <section
      aria-label={label}
      aria-busy={loading || undefined}
      className={cx(
        'overflow-hidden text-content',
        framed && 'rounded-card border border-line bg-panel',
        className,
      )}
    >
      {title && (
        <div className="data-table-heading">
          <h2>{title}</h2>
          {countLabel != null && <span>{countLabel}</span>}
        </div>
      )}
      {toolbar && <div className="data-table-toolbar border-b border-line p-3">{toolbar}</div>}
      {/* relative: keeps absolutely placed content (sr-only labels, menus) inside the scroll box */}
      <div className="relative overflow-x-auto">
        <table className={cx('w-full text-center text-xs', minWidthClass)}>
          <thead className="bg-table text-muted">
            <tr>
              {selecting && (
                <th scope="col" className={cx(cellPadding, 'w-10')}>
                  <Checkbox
                    aria-label="Select all rows on this page"
                    checked={allSelected}
                    indeterminate={selectedHere.length > 0 && !allSelected}
                    onChange={toggleAll}
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cx(
                    'px-3 py-2 font-semibold',
                    column.align === 'start' && 'text-left',
                    column.align === 'end' && 'text-right',
                    visibility(column),
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{body}</tbody>
          {totals && totals.length > 0 && !loading && !error && visibleRows.length > 0 && (
            <tfoot className="bg-surface font-semibold">
              {totals.map((total) => {
                const first = columns.findIndex((column) => total.values[column.key] !== undefined);
                const span = (first < 0 ? columns.length : first) + (selecting ? 1 : 0);
                return (
                  <tr key={total.key} className="border-t border-line">
                    {span > 0 && (
                      <th scope="row" colSpan={span} className={cx(cellPadding, 'font-semibold')}>
                        {total.label}
                      </th>
                    )}
                    {first >= 0 &&
                      columns.slice(first).map((column) => (
                        <td
                          key={column.key}
                          className={cx(
                            cellPadding,
                            column.align === 'start' && 'text-left',
                            column.align === 'end' && 'text-right',
                            visibility(column),
                          )}
                        >
                          {total.values[column.key]}
                        </td>
                      ))}
                  </tr>
                );
              })}
            </tfoot>
          )}
        </table>
      </div>
      {(activeSummary || footerNote || activePagination) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-3 py-2 text-xs text-muted">
          <span>{activeSummary}</span>
          {activePagination ? <Pagination {...activePagination} label={`${label} pages`} /> : footerNote}
        </div>
      )}
    </section>
  );
}
