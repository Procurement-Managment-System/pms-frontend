import type { ReactNode } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

type StatusItem = { name: string; value: number; colour: string; id?: string };

/** Shared reference composition: centred ring beside a compact, centred legend. */
export function OverviewStatusChart({
  items,
  value,
  caption,
  label,
  className = '',
  neutral = false,
  onSelect,
  emptyText,
}: {
  items: StatusItem[];
  value: ReactNode;
  caption?: string;
  label: string;
  className?: string;
  neutral?: boolean;
  /** Optional: makes each status (legend row and ring segment) open its own list. */
  onSelect?: (item: StatusItem) => void;
  /** Optional: shown instead of an empty ring when every value is 0. */
  emptyText?: string;
}) {
  const populated = items.some((item) => item.value > 0);
  if (emptyText && !populated && !neutral) {
    return <p className={`overview-status-empty p-5 text-center text-xs text-muted ${className}`}>{emptyText}</p>;
  }
  const chartItems = neutral
    ? [{ name: 'Requests', value: 1, colour: 'var(--line)' }]
    : populated ? items : [{ name: 'No records', value: 1, colour: 'var(--line)' }];
  return (
    <div className={`overview-status-chart ${className}`}>
      <div className="overview-status-ring" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartItems}
              dataKey="value"
              nameKey="name"
              innerRadius="64%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="none"
              isAnimationActive={false}
              {...(onSelect && populated && !neutral
                ? { onClick: (_: unknown, index: number) => onSelect(chartItems[index]), cursor: 'pointer' }
                : {})}
            >
              {chartItems.map((item) => (
                <Cell key={item.name} fill={item.colour} />
              ))}
            </Pie>
            {populated && !neutral && <Tooltip />}
          </PieChart>
        </ResponsiveContainer>
        <div className={`overview-chart-centre${neutral ? ' overview-chart-centre--neutral' : ''}`}>
          <strong>{value}</strong>
          {caption && <small>{caption}</small>}
        </div>
      </div>
      <ul className="overview-status-legend" data-dense={items.length > 4}>
        {items.map((item) => (
          <li key={item.name}>
            {onSelect ? (
              <button type="button" className="overview-status-select" onClick={() => onSelect(item)}
                aria-label={`${item.name}: ${item.value}. Open these requests`}>
                <span>
                  <i style={{ backgroundColor: item.colour }} />
                  {item.name}
                </span>
                <strong>{item.value}</strong>
              </button>
            ) : (
              <>
                <span>
                  <i style={{ backgroundColor: item.colour }} />
                  {item.name}
                </span>
                <strong>{item.value}</strong>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** All roles supply values; arc geometry, figure order and typography stay shared. */
export function OverviewGauge({
  percent,
  caption,
  left,
  right,
  description,
  segments,
  figures,
}: {
  percent: number | null;
  caption: string;
  left: { value: ReactNode; label: string; description?: string };
  right: { value: ReactNode; label: string; description?: string };
  description?: string;
  /** Optional: fill the arc in parts (each a percentage of the whole) with a legend, instead of one colour. */
  segments?: { label: string; percent: number; colour: string }[];
  /** Optional: replaces the two figures under the arc. */
  figures?: { value: ReactNode; label: string; description?: string }[];
}) {
  const bounded = Math.max(0, Math.min(100, percent ?? 0));
  const segmentEnds = segments?.reduce<number[]>((ends, segment) => [...ends, (ends.at(-1) ?? 0) + Math.max(0, segment.percent)], []);
  const tickFill = (position: number) => {
    if (!segments || !segmentEnds) return position <= bounded ? 'var(--overview-gauge-fill)' : 'var(--overview-gauge-track)';
    const index = segmentEnds.findIndex((end) => position <= Math.min(100, end));
    return index === -1 ? 'var(--overview-gauge-track)' : segments[index].colour;
  };
  return (
    <div className="overview-gauge-chart" title={description}>
      <div
        className="overview-gauge-arc"
        role="img"
        aria-label={percent === null ? `${caption}: unavailable` : `${percent}% ${caption}`}
      >
        <svg viewBox="0 0 200 112" aria-hidden="true">
          {Array.from({ length: 24 }, (_, index) => (
            <rect
              key={index}
              x="96"
              y="13"
              width="8"
              height="21"
              rx="2.5"
              transform={`rotate(${-90 + (index / 23) * 180} 100 100)`}
              fill={tickFill(((index + 0.5) / 24) * 100)}
            />
          ))}
        </svg>
        <div className="overview-chart-centre">
          <strong>{percent === null ? '—' : `${percent}%`}</strong>
          <small>{caption}</small>
        </div>
      </div>
      {segments && (
        <ul className="overview-gauge-legend" aria-label="Gauge key">
          {segments.map((segment) => (
            <li key={segment.label}><i style={{ backgroundColor: segment.colour }} aria-hidden="true" />{segment.label}</li>
          ))}
        </ul>
      )}
      <div className="overview-gauge-values" data-count={figures?.length}>
        {(figures ?? [left, right]).map((item, index) => (
          <div key={index} title={item.description}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
