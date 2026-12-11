import { useId, useState, type ReactNode } from 'react';
import { DataTable, type DataTableProps } from './DataTable.tsx';
import './listTable.css';

export interface ListTableProps<Row> extends Omit<
  DataTableProps<Row>,
  'toolbar' | 'summary' | 'pagination' | 'framed' | 'footerNote' | 'className'
> {
  title: string;
  /** Short count label, e.g. "12 requests". The footer counts filtered rows. */
  countLabel: string;
  toolbar?: ReactNode;
  pageSize?: number;
  /** Optional count label shown beside the title while rows load. */
  loadingCountLabel?: string;
  /** Search/filter values joined into a key; changing it returns to page one. */
  pageResetKey?: string;
  /** Omit the footer when the filtered results fit on one page. */
  hideSinglePageFooter?: boolean;
}

/** Shared list-page panel: heading, integrated controls, scrollable rows and pagination. */
export function ListTable<Row>({
  title,
  countLabel,
  toolbar,
  rows,
  pageSize = 20,
  loadingCountLabel,
  pageResetKey = '',
  hideSinglePageFooter = false,
  loading,
  error,
  ...table
}: ListTableProps<Row>) {
  const headingId = useId();
  const [navigation, setNavigation] = useState({ key: pageResetKey, page: 1 });
  const size = Math.max(1, pageSize);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(navigation.key === pageResetKey ? navigation.page : 1, pageCount);
  const start = (page - 1) * size;
  const showFooter = !loading && !error && (!hideSinglePageFooter || pageCount > 1);
  // Remember each reset as it happens, so clearing a filter cannot restore an old page.
  if (navigation.key !== pageResetKey || navigation.page !== page) {
    setNavigation({ key: pageResetKey, page });
  }

  return (
    <section className="list-table-panel" aria-labelledby={headingId}>
      <div className="list-table-heading">
        <h2 id={headingId}>{title}</h2>
        <span className="text-xs text-muted">{loading ? loadingCountLabel ?? 'Loading…' : countLabel}</span>
      </div>
      {toolbar}
      <DataTable
        {...table}
        className="list-table-data"
        framed={false}
        rows={rows.slice(start, start + size)}
        loading={loading}
        error={error}
        summary={
          showFooter
            ? `Showing ${rows.length ? start + 1 : 0}–${Math.min(start + size, rows.length)} of ${rows.length}`
            : undefined
        }
        pagination={
          showFooter
            ? {
                page,
                pageCount,
                onPageChange: (next) => setNavigation({ key: pageResetKey, page: next }),
              }
            : undefined
        }
      />
    </section>
  );
}

/** One responsive control row; keep filters in this panel, above the column headers. */
export function TableToolbar({
  search,
  filters,
  className,
}: {
  search: ReactNode;
  filters?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`list-table-toolbar${className ? ` ${className}` : ''}`}>
      <div className="list-table-search">{search}</div>
      {filters && <div className="list-table-filters">{filters}</div>}
    </div>
  );
}
