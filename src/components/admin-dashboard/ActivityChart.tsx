import { createElement, useId, useState } from 'react';
import { LuCalendarDays } from 'react-icons/lu';
import { DashboardPanel } from '../dashboard/index.ts';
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
}: ActivityChartProps) {
  const label = metricLabel ?? valueLabel;
  const gradientId = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const points = summaryUnavailable ? [] : buildActivityTimeline(activity.points, from, to);
  const minimum = 0;
  const maximum = Math.max(2, Math.ceil(Math.max(minimum, ...points.map((point) => point.value)) / 2) * 2);
  const total = points.reduce((sum, point) => sum + point.value, 0);
  // Fixed reference markers match the axis labels. Intermediate records remain
  // in the line and reveal their marker only while hovered or keyboard focused.
  const tickCount = Math.min(6, points.length);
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
      action={
        <span className="dashboard-chart-period">
          {periodLabel && <LuCalendarDays aria-hidden="true" />}
          {periodLabel ?? `${from} – ${to}`}
        </span>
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
          {points.length ? (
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
                    <stop offset="0%" stopColor="#a494ff" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#a494ff" stopOpacity="0.03" />
                  </linearGradient>
                </defs>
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
                    {Math.ceil((minimum + maximum) / 2)}
                  </text>
                  <text x="3" y="194">
                    {minimum}
                  </text>
                </g>
                {first && last && (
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
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={hovered === index && points[index].value > 0 ? 5 : tickIndices.has(index) ? 3 : 8}
                      fill={tickIndices.has(index) || (hovered === index && points[index].value > 0) ? '#c4b8ff' : 'transparent'}
                      tabIndex={0}
                      role="button"
                      aria-label={`${points[index].tooltipLabel}: ${points[index].value} ${label.toLowerCase()}`}
                      onFocus={() => setHovered(index)}
                      onBlur={() => setHovered(null)}
                    />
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
