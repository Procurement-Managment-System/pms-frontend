import { createElement, useId, useRef, useState } from 'react';
import { LuCalendarDays, LuChevronDown } from 'react-icons/lu';
import { DashboardPanel } from '../dashboard/index.ts';
import { DatePicker } from '../../design-system/ui/index.ts';
import type { DashboardData } from '../../types';
import { buildActivityTimeline } from '../../utils/activityTimeline.ts';

interface ActivityChartProps {
  activity: DashboardData['activity'];
  days?: number;
  onPeriodChange?: (days: number) => void;
  title?: string;
  valueLabel?: string;
  from: string;
  to: string;
  metricLabel?: string;
  summaryUnavailable?: boolean;
  /** Optional display-only date range label; the underlying chart range remains unchanged. */
  periodLabel?: string;
  editableRange?: { from: string; to: string; onChange: (range: { from?: string; to?: string }) => void };
  loading?: boolean;
  errorMessage?: string;
  /** Supplier dashboard trend treatment matching its visual reference. */
  referenceStyle?: boolean;
}
export function ActivityChart({
  activity,
  from,
  to,
  title = 'System activity',
  metricLabel,
  valueLabel = 'Recorded actions',
  summaryUnavailable = false,
  periodLabel,
  editableRange,
  loading = false,
  errorMessage,
  referenceStyle = false,
  days = 30,
  onPeriodChange,
}: ActivityChartProps) {
  const label = metricLabel ?? valueLabel;
  const gradientId = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const periodPicker = useRef<HTMLDetailsElement>(null);
  const points = buildActivityTimeline(summaryUnavailable ? [] : activity.points, from, to);
  const minimum = 0;
  const observedMaximum = Math.max(minimum, ...points.map((point) => point.value));
  const maximum = referenceStyle
    ? Math.max(3, Math.ceil(observedMaximum / 3) * 3)
    : Math.max(2, Math.ceil(observedMaximum / 2) * 2);
  const total = points.reduce((sum, point) => sum + point.value, 0);
  // Fixed reference markers match the axis labels. Intermediate records remain
  // in the line and reveal their marker only while hovered or keyboard focused.
  const tickCount = Math.min(referenceStyle ? 8 : 6, points.length);
  const tickIndices = new Set(Array.from({ length: tickCount }, (_, index) =>
    Math.round((index * (points.length - 1)) / Math.max(1, tickCount - 1)),
  ));
  const coordinates = points.map((point, index) => ({
    x: points.length === 1 ? 310 : 30 + (index / (points.length - 1)) * 560,
    y: 190 - ((point.value - minimum) / (maximum - minimum)) * 160,
  }));
  const line = coordinates
    .map((point, index) => {
      if (!index) return `M${point.x} ${point.y}`;
      const previous = coordinates[index - 1],
        middle = (previous.x + point.x) / 2;
      return `C${middle} ${previous.y} ${middle} ${point.y} ${point.x} ${point.y}`;
    })
    .join(' ');
  const first = coordinates[0],
    last = coordinates.at(-1);
  const active = hovered !== null ? points[hovered] : undefined;
  const activeCoordinate = hovered !== null ? coordinates[hovered] : undefined;
  return (
    <DashboardPanel
      title={title}
      className="activity-card"
      action={editableRange ? <details className="dashboard-chart-period-control dashboard-chart-date-range">
        <summary className="dashboard-chart-period" aria-label={`Edit activity date range, ${editableRange.from} to ${editableRange.to}`}>
          <LuCalendarDays aria-hidden="true" />
          <span>{editableRange.from} – {editableRange.to}</span>
          <LuChevronDown aria-hidden="true" />
        </summary>
        <div className="dashboard-chart-date-range__inputs">
          <label htmlFor="system-activity-from">From</label>
          <DatePicker id="system-activity-from" aria-label="Activity start date" value={editableRange.from} max={editableRange.to || undefined} onChange={(event) => editableRange.onChange({ from: event.target.value })} />
          <label htmlFor="system-activity-to">To</label>
          <DatePicker id="system-activity-to" aria-label="Activity end date" value={editableRange.to} min={editableRange.from || undefined} onChange={(event) => editableRange.onChange({ to: event.target.value })} />
        </div>
      </details> :
        onPeriodChange ? <details className="dashboard-chart-period-control" ref={periodPicker}>
          <summary className="dashboard-chart-period">
            <LuCalendarDays aria-hidden="true" />
            {periodLabel ?? `${from} – ${to}`}
            <LuChevronDown aria-hidden="true" />
          </summary>
          <div className="dashboard-chart-period-options" role="group" aria-label="Choose quotation trend period">
            {[7, 30, 90, 365].map((option) => <button
              type="button"
              key={option}
              aria-pressed={days === option}
              onClick={() => {
                onPeriodChange(option);
                if (periodPicker.current) periodPicker.current.open = false;
              }}
            >{option === 365 ? 'Last 12 months' : `Last ${option} days`}</button>)}
          </div>
        </details> : <span className="dashboard-chart-period">{periodLabel ?? `${from} – ${to}`}</span>
      }
    >
      <div className="activity-chart-body">
        <div className="activity-summary">
          <strong>{summaryUnavailable ? '—' : total}</strong>
          <span>{label}</span>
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
        <div className="chart min-w-0 flex-1 pt-0.5" onPointerLeave={() => setHovered(null)}>
          {loading ? <p role="status" className="dashboard-chart-empty">Loading activity for selected dates…</p> : errorMessage ? <p role="alert" className="dashboard-chart-empty">{errorMessage}</p> : points.length ? (
            <>
              <svg
                viewBox="0 0 600 240"
                preserveAspectRatio="none"
                data-y-min={minimum}
                data-y-max={maximum}
                role="img"
                aria-label={`${title} from ${from} to ${to}`}
                onPointerMove={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  const x = ((event.clientX - bounds.left) / bounds.width) * 600;
                  setHovered(
                    Math.max(
                      0,
                      Math.min(
                        points.length - 1,
                        Math.round(((x - 30) / 560) * (points.length - 1)),
                      ),
                    ),
                  );
                }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-purple)" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="var(--chart-purple)" stopOpacity="0.03" />
                  </linearGradient>
                </defs>
                <g className="grid-lines">
                  {(referenceStyle ? [30, 83.33, 136.67, 190] : [30, 110, 190]).map((y) => (
                    <line key={y} x1="30" y1={y} x2="590" y2={y} />
                  ))}
                </g>
                <g className="axis-text">
                  <text x="3" y="34">
                    {maximum}
                  </text>
                  {referenceStyle ? <>
                    <text x="3" y="87">{Math.round(maximum * 2 / 3)}</text>
                    <text x="3" y="140">{Math.round(maximum / 3)}</text>
                  </> : <text x="3" y="114">{Math.ceil((minimum + maximum) / 2)}</text>}
                  <text x="3" y="194">
                    {minimum}
                  </text>
                </g>
                {first && last && !referenceStyle && (
                  <path
                    className="chart-area"
                    style={{ fill: `url(#${gradientId})` }}
                    d={`${line} L${last.x} 190 L${first.x} 190 Z`}
                  />
                )}
                {createElement('path', {
                  className: 'chart-line',
                  vectorEffect: 'non-scaling-stroke',
                  d: line,
                })}
                {coordinates.map((point, index) => (
                  <g key={`${points[index].label}-${index}`}>
                    {!summaryUnavailable && <circle
                      className={tickIndices.has(index) ? 'chart-point-visible' : 'chart-point-hit-area'}
                      cx={point.x}
                      cy={point.y}
                      r={hovered === index && points[index].value > 0
                        ? referenceStyle ? 2.5 : 5
                        : tickIndices.has(index) ? referenceStyle ? 1.5 : 3 : 8}
                      fill={tickIndices.has(index) || (hovered === index && points[index].value > 0) ? 'var(--color-brand-blue-100)' : 'transparent'}
                      tabIndex={0}
                      role="button"
                      aria-label={`${points[index].tooltipLabel}: ${points[index].value} ${label.toLowerCase()}`}
                      onFocus={() => setHovered(index)}
                      onBlur={() => setHovered(null)}
                    />}
                    {tickIndices.has(index) && <text
                      className="dashboard-month-label"
                      x={point.x}
                      y="224"
                      textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
                    >
                      {points[index].label}
                    </text>}
                  </g>
                ))}
              </svg>
              {active && activeCoordinate && (
                <div
                  className="dashboard-chart-tooltip"
                  role="status"
                  style={{
                    left: `${Math.max(10, Math.min(85, (activeCoordinate.x / 600) * 100))}%`,
                    top: `${Math.max(2, (activeCoordinate.y / 240) * 100 - 25)}%`,
                  }}
                >
                  <strong>{active.tooltipLabel}</strong>
                  <span>
                    {active.value === 0
                      ? 'No records'
                      : `${active.value} ${label.toLowerCase()}`}
                  </span>
                </div>
              )}
            </>
          ) : (
            <p className="dashboard-empty-chart">Select a valid date range.</p>
          )}
        </div>
      </div>
    </DashboardPanel>
  );
}
