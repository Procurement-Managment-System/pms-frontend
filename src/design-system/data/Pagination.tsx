import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { cx } from '../../lib/cx.ts';
import { pageWindow } from './pageWindow.ts';

export interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  /** Names the control for screen readers ("Purchase request pages"). */
  label?: string;
  /** Shows Previous and Next text alongside the directional icons. */
  showLabels?: boolean;
  /** Keeps the current page and disabled navigation visible when there is only one page. */
  showSinglePage?: boolean;
}

const button =
  'grid size-8 place-items-center rounded-control border text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40';
const labeledButton =
  'inline-flex h-8 w-auto min-w-8 items-center gap-1 rounded-control border px-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40';

export function Pagination({ page, pageCount, onPageChange, label = 'Pages', showLabels = false, showSinglePage = false }: PaginationProps) {
  if (pageCount <= 1 && !showSinglePage) return null;
  return (
    <nav aria-label={label} className="flex items-center gap-1">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={cx(showLabels ? labeledButton : button, 'border-line bg-panel text-content')}
      >
        <LuChevronLeft aria-hidden="true" />
        {showLabels && <span>Previous</span>}
      </button>
      {pageWindow(page, pageCount).map((number) => (
        <button
          key={number}
          type="button"
          aria-current={number === page ? 'page' : undefined}
          onClick={() => onPageChange(number)}
          className={cx(
            button,
            number === page
              ? 'border-brand-500 bg-brand-500 text-white'
              : 'border-line bg-panel text-content hover:bg-surface',
          )}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pageCount}
        onClick={() => onPageChange(page + 1)}
        className={cx(showLabels ? labeledButton : button, 'border-line bg-panel text-content')}
      >
        {showLabels && <span>Next</span>}
        <LuChevronRight aria-hidden="true" />
      </button>
    </nav>
  );
}
