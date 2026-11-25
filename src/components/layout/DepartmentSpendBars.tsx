import { formatMoney } from '../../lib/format/index.ts';

export function DepartmentSpendBars({
  departments,
}: {
  departments: { id: number | string; name: string; spent: number }[];
}) {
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
