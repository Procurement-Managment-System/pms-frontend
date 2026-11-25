import { shortDepartmentName, spendAxis } from '../../lib/chart/spendAxis.ts';
import { formatMoney, formatMoneyCompact } from '../../lib/format/index.ts';

type DepartmentSpend = { id: number | string; name: string; spent: number; committed?: number };



/** Budget Holder variant: committed and spent per department, readable axis and names. */
function BudgetHolderSpendBars({ departments, emptyText }: { departments: DepartmentSpend[]; emptyText: string }) {
  const values = departments.flatMap(({ spent, committed = 0 }) => [spent, committed]);
  if (!values.some((value) => value > 0)) {
    return <p className="bh-spend-empty p-5 text-center text-xs text-muted">{emptyText}</p>;
  }
  const { top, step } = spendAxis(Math.max(...values));
  const ticks = [4, 3, 2, 1, 0].map((index) => index * step);
  const height = (value: number) => `${Math.max(0, Math.min(100, (value / top) * 100))}%`;
  return (
    <div className="bh-spend">
      <ul className="bh-spend-legend" aria-label="Chart key">
        <li><i className="is-committed" aria-hidden="true" />Committed</li>
        <li><i className="is-spent" aria-hidden="true" />Spent</li>
      </ul>
      <div className="bh-spend-chart">
        <div className="bh-spend-axis" aria-hidden="true">
          {ticks.map((tick) => <span key={tick} style={{ top: `${100 - (tick / top) * 100}%` }}>{tick ? formatMoneyCompact(tick) : 'UGX 0'}</span>)}
        </div>
        <div className="bh-spend-plot">
          {ticks.map((tick) => <i key={tick} className="bh-spend-gridline" style={{ top: `${100 - (tick / top) * 100}%` }} aria-hidden="true" />)}
          {departments.map(({ id, name, spent, committed = 0 }) => (
            <div key={id} className="bh-spend-group" role="img" title={`${name}: committed ${formatMoney(committed)}, spent ${formatMoney(spent)}`}
              aria-label={`${name}: committed ${formatMoney(committed)}, spent ${formatMoney(spent)}`}>
              <i className="bh-spend-bar is-committed" style={{ height: height(committed) }} />
              <i className="bh-spend-bar is-spent" style={{ height: height(spent) }} />
            </div>
          ))}
        </div>
        <div className="bh-spend-names" aria-hidden="true">
          {departments.map(({ id, name }) => (
            <span key={id} title={name}>
              <span className="bh-spend-name-full">{name}</span>
              <span className="bh-spend-name-short">{shortDepartmentName(name)}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DepartmentSpendBars({
  departments,
  variant = 'default',
  emptyText = 'No spending recorded yet',
}: {
  departments: DepartmentSpend[];
  /** `budget-holder` draws committed beside spent; the default is the shared spent-only chart. */
  variant?: 'default' | 'budget-holder';
  /** Budget Holder variant: shown instead of the chart when every value is 0. */
  emptyText?: string;
}) {
  if (variant === 'budget-holder') return <BudgetHolderSpendBars departments={departments} emptyText={emptyText} />;
  const maximum = Math.max(1, ...departments.map(({ spent }) => spent));
  return (
    <div className="proc-bar-chart">
      <div className="axis">
        <span>{formatMoney(maximum)}</span>
        <span>{formatMoney(Math.round(maximum * 2 / 3))}</span>
        <span>{formatMoney(Math.round(maximum / 3))}</span>
        <span>UGX 0</span>
      </div>
      {departments.map(({ id, name, spent }, index) => (
        <div className="proc-bar-wrap" key={id}>
          <i className={`proc-bar bar-${index % 3}`} style={{ height: `${spent / maximum * 100}%` }}
            tabIndex={0} aria-label={`${name}: ${formatMoney(spent)}`}>
            <span className="proc-bar-tooltip">
              <strong>{name}</strong>
              <small>{formatMoney(spent)} spent</small>
            </span>
          </i>
          <small>{name}</small>
        </div>
      ))}
    </div>
  );
}
