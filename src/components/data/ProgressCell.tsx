import { cx } from '../../lib/cx.ts';

export interface ProgressCellProps {
  /** 0–100. Values above 100 fill the bar and still show the real number. */
  percent: number;
  /** Decimal places in the label (default 0). */
  digits?: number;
  tone?: 'accent' | 'success';
}

/** A short bar with a percentage, for progress or share columns in a table. */
export function ProgressCell({ percent, digits = 0, tone = 'accent' }: ProgressCellProps) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div className="flex items-center gap-2">
      <span
        className="h-1.5 w-20 overflow-hidden rounded-full bg-table"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
        aria-label={`${percent.toFixed(digits)}%`}
      >
        <span
          className={cx(
            'block h-full rounded-full',
            tone === 'success' ? 'bg-emerald-500' : 'bg-accent',
          )}
          style={{ width: `${width}%` }}
        />
      </span>
      <span className="text-[10px] font-semibold text-muted">{percent.toFixed(digits)}%</span>
    </div>
  );
}
