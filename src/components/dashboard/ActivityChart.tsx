import type { DashboardData } from '../../types';

interface ActivityChartProps {
  activity: DashboardData['activity'];
  days: number;
  onPeriodChange: (days: number) => void;
}

export function ActivityChart({ activity, days, onPeriodChange }: ActivityChartProps) {
  const points = activity.points;
  const maximum = Math.max(1, ...points.map((point) => point.value));
  // Scale values from the selected data source into the plot.
  const coordinates = points.map((point, index) => ({
    x: points.length === 1 ? 310 : 30 + (index / (points.length - 1)) * 560,
    y: 190 - (point.value / maximum) * 160,
  }));
  const line = coordinates
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
    .join(' ');
  const first = coordinates[0];
  const last = coordinates.at(-1);
  return (
    <section className="card min-h-[320px]">
      <div className="card-heading">
        <h2>System activity</h2>
        <select
          aria-label="Activity period"
          value={days}
          onChange={(event) => onPeriodChange(Number(event.target.value))}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>
      <div className="flex flex-col gap-4 min-[480px]:flex-row lg:gap-5">
        <div className="activity-summary">
          <strong>{activity.total}</strong>
          <span>Recorded actions</span>
          {activity.changePercent !== null && (
            <>
              <b className={activity.changePercent < 0 ? 'text-warning!' : ''}>
                {activity.changePercent > 0 ? '+' : ''}
                {activity.changePercent}%
              </b>
              <small>vs. previous period</small>
            </>
          )}
        </div>
        <div className="chart min-w-0 flex-1 pt-0.5">
          {points.length ? (
            <>
              <svg
                viewBox="0 0 600 220"
                preserveAspectRatio="none"
                role="img"
                aria-label={`System activity over the last ${days} days`}
              >
                <g className="grid-lines">
                  {[30, 110, 190].map((y) => (
                    <line key={y} x1="30" y1={y} x2="590" y2={y} />
                  ))}
                </g>
                <g className="axis-text">
                  <text x="3" y="34">
                    {maximum}
                  </text>
                  <text x="3" y="114">
                    {Math.round(maximum / 2)}
                  </text>
                  <text x="3" y="194">
                    0
                  </text>
                </g>
                {first && last && (
                  <path className="chart-area" d={`${line} L${last.x} 190 L${first.x} 190 Z`} />
                )}
                <path className="chart-line" vectorEffect="non-scaling-stroke" d={line} />
                {coordinates.length === 1 && first && (
                  <circle cx={first.x} cy={first.y} r="4" className="fill-accent" />
                )}
              </svg>
              <div className="chart-labels">
                {points
                  .filter(
                    (_, index) =>
                      index === 0 ||
                      index === points.length - 1 ||
                      index % Math.max(1, Math.ceil(points.length / 5)) === 0,
                  )
                  .map((point, index) => (
                    <span key={index}>{point.label}</span>
                  ))}
              </div>
            </>
          ) : (
            <p className="flex h-52 items-center justify-center">
              No activity recorded for this period.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
