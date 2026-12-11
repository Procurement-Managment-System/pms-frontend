import type { ReactNode } from 'react';
import type { DashboardData, ActivityRecord } from '../../types';
import { DashboardPanel } from '../dashboard/index.ts';
import { useState } from 'react';
import { ChartTooltip } from './ChartTooltip.tsx';
import { buildActivityTimeline } from '../../utils/activityTimeline.ts';

interface Props {
  records: ActivityRecord[];
  points: DashboardData['activity']['points'];
  total: number;
  variant?: 'module' | 'overview' | 'both' | 'procurement-module' | 'procurement-overview';
  dataUnavailable?: boolean;
  title?: string;
  metricLabel?: string;
  groupsOverride?: { label: string; value: number }[];
  barsOverride?: { label: string; value: number; tooltipLabel: string }[];
  unavailableMessage?: string;
  action?: ReactNode;
}
export function AdminActivityCharts({ records, points, total, variant = 'both', dataUnavailable = false, title, metricLabel, groupsOverride, barsOverride, unavailableMessage, action }: Props) {
  const [hoveredModule, setHoveredModule] = useState<number | null>(null);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const procurementView = variant.startsWith('procurement-');
  const moduleDefinitions = procurementView ? [
    { label: 'Purchase Orders', aliases: ['purchase orders', 'purchase order'] },
    { label: 'RFQs', aliases: ['rfqs', 'rfq', 'sourcing'] },
    { label: 'Supplier Management', aliases: ['supplier management', 'suppliers'] },
    { label: 'Deliveries', aliases: ['deliveries', 'delivery'] },
    { label: 'Contract Management', aliases: ['contract management', 'contracts'] },
    { label: 'Requisitions', aliases: ['requisitions', 'requisition'] },
  ] : [
    { label: 'Users & permissions', aliases: ['users', 'users & permissions', 'permissions'] },
    { label: 'Organisations', aliases: ['organisations', 'organisation', 'departments'] },
    { label: 'Procurement', aliases: ['procurement', 'procurement configuration', 'suppliers'] },
    { label: 'Workflow', aliases: ['workflow', 'workflow configuration', 'approvals'] },
    { label: 'Configuration', aliases: ['configuration', 'system settings'] },
    { label: 'Support & activity', aliases: ['support & activity', 'support', 'audit'] },
  ];
  const groups = groupsOverride ?? moduleDefinitions.map(({ label, aliases }) => ({
    label,
    value: records.filter((record) => aliases.includes(record.module.toLowerCase().trim())).length,
  }));
  const count = Math.max(6, groups.length);
  const position = (index: number, radius: number) => ({
    x: 120 + Math.sin((index / count) * Math.PI * 2) * radius,
    y: 94 - Math.cos((index / count) * Math.PI * 2) * radius,
  });
  const polygon = (radius: number) =>
    Array.from({ length: count }, (_, index) => {
      const point = position(index, radius);
      return `${point.x},${point.y}`;
    }).join(' ');
  const max = Math.max(1, ...groups.map((group) => group.value));
  const dataPolygon = Array.from({ length: count }, (_, index) => {
    const point = position(index, ((groups[index]?.value ?? 0) / max) * 55);
    return `${point.x},${point.y}`;
  }).join(' ');
  const bars = dataUnavailable ? [] : barsOverride ?? buildActivityTimeline(
    points,
    points[0]?.date ?? '',
    points.at(-1)?.date ?? '',
  ).slice(-7);
  const maximum = Math.max(1, ...bars.map((point) => point.value));
  return (
    <>
      {variant !== 'overview' && variant !== 'procurement-overview' && (
        <DashboardPanel title={title ?? (procurementView ? 'Procurement Activity by Module' : 'Activity by module')} className="dashboard-radar-card" action={action}>
          {dataUnavailable ? <p className="dashboard-chart-empty">{unavailableMessage ?? 'Procurement activity is not available yet.'}</p> : groups.length > 0 ? (
            <div
              className="dashboard-chart-interactive"
              onPointerLeave={() => setHoveredModule(null)}
            >
              <svg
                className="dashboard-radar"
                viewBox="0 0 240 190"
                role="img"
                onPointerMove={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  const x = ((event.clientX - bounds.left) / bounds.width) * 240 - 120;
                  const y = ((event.clientY - bounds.top) / bounds.height) * 190 - 94;
                  const angle = (Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2);
                  const index = Math.round((angle / (Math.PI * 2)) * count) % count;
                  setHoveredModule(index < groups.length ? index : null);
                }}
                aria-label={
                  groups.length
                    ? groups
                    .map((group) => `${group.label}: ${group.value} ${metricLabel ?? (procurementView ? 'transactions' : 'recorded actions')}`)
                        .join(', ')
                    : 'No module activity recorded'
                }
              >
                {[14, 28, 42, 56].map((radius) => (
                  <polygon
                    key={radius}
                    points={polygon(radius)}
                    fill="none"
                    stroke="var(--subtle)"
                    strokeWidth=".6"
                  />
                ))}
                {Array.from({ length: count }, (_, index) => {
                  const point = position(index, 56);
                  return (
                    <line
                      key={index}
                      x1="120"
                      y1="94"
                      x2={point.x}
                      y2={point.y}
                      stroke="var(--subtle)"
                      strokeWidth=".6"
                    />
                  );
                })}
                {groups.length > 0 && (
                  <polygon
                    points={dataPolygon}
                    fill="color-mix(in srgb, var(--chart-purple) 44%, transparent)"
                    stroke="var(--color-brand-blue-300)"
                    strokeWidth="1.5"
                  />
                )}
                {groups.map((group, index) => {
                  const point = position(index, 78);
                  const words = group.label.split(' ');
                  const lines =
                    group.label.length > 16
                      ? [
                          words.slice(0, Math.ceil(words.length / 2)).join(' '),
                          words.slice(Math.ceil(words.length / 2)).join(' '),
                        ]
                      : [group.label];
                  return (
                    <g key={group.label}>
                      <circle
                        cx={position(index, (group.value / max) * 55).x}
                        cy={position(index, (group.value / max) * 55).y}
                        r={hoveredModule === index ? 4 : 3}
                        fill={hoveredModule === index ? 'var(--color-brand-blue-100)' : 'var(--color-brand-blue-300)'}
                        tabIndex={0}
                        role="button"
                        aria-label={`${group.label}: ${group.value} ${metricLabel ?? 'actions'}`}
                        onFocus={() => setHoveredModule(index)}
                        onBlur={() => setHoveredModule(null)}
                      />
                      <text
                        key={group.label}
                        x={point.x}
                        y={point.y}
                        textAnchor="middle"
                        fill="var(--muted)"
                        fontSize="8"
                      >
                        <title>{`${group.label}: ${group.value} actions`}</title>
                        {lines.map((line, lineIndex) => (
                          <tspan key={lineIndex} x={point.x} dy={lineIndex === 0 ? 0 : 10}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {hoveredModule !== null && groups[hoveredModule] && (
                <ChartTooltip
                  label={groups[hoveredModule].label}
                  detail={`${groups[hoveredModule].value} ${metricLabel ?? 'recorded actions'}`}
                />
              )}
            </div>
          ) : (
            <div className="dashboard-module-summary">
              {groups.length ? (
                groups.map((group) => (
                  <div key={group.label}>
                    <span>{group.label}</span>
                    <strong>{group.value}</strong>
                    <div>
                      <i style={{ width: `${(group.value / max) * 100}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <p>No module activity recorded.</p>
              )}
            </div>
          )}
        </DashboardPanel>
      )}
      {variant !== 'module' && variant !== 'procurement-module' && (
        <DashboardPanel title={title ?? (procurementView ? 'Procurement Summary' : 'Activity overview')} className="dashboard-bars-card">
          <p>{metricLabel ?? (procurementView ? 'Total Transactions' : 'Recorded actions')}: {dataUnavailable ? '—' : total}</p>
          <div className="dashboard-chart-interactive" onPointerLeave={() => setHoveredBar(null)}>
            <svg
              className="dashboard-bars"
              viewBox="0 0 200 155"
              role="img"
              onPointerMove={(event) => {
                if (!bars.length) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                const x = ((event.clientX - bounds.left) / bounds.width) * 200;
                setHoveredBar(
                  Math.max(
                    0,
                    Math.min(bars.length - 1, Math.floor((x - 25) / (170 / bars.length))),
                  ),
                );
              }}
              aria-label={
                bars.length
                  ? bars.map((point) => `${point.label}: ${point.value} ${metricLabel ?? 'actions'}`).join(', ')
                  : procurementView ? 'No transaction data available' : 'No activity trend points available'
              }
            >
              {[0, 1, 2, 3, 4].map((index) => (
                <g key={index}>
                  <line
                    x1="22"
                    x2="194"
                    y1={125 - index * 26}
                    y2={125 - index * 26}
                    stroke="var(--subtle)"
                    strokeWidth=".5"
                  />
                  <text
                    x="18"
                    y={128 - index * 26}
                    textAnchor="end"
                    fill="var(--subtle)"
                    fontSize="7"
                  >
                    {Math.round((maximum / 4) * index)}
                  </text>
                </g>
              ))}
              {bars.map((point, index) => {
                const width = 170 / Math.max(1, bars.length);
                const height = (point.value / maximum) * 104;
                return (
                  <g key={`${point.label}-${index}`}>
                    <rect
                      x={25 + index * width}
                      y={125 - height}
                      width={Math.max(3, width - 6)}
                      height={height}
                      rx="6"
                      fill={
                        index === (hoveredBar ?? Math.floor(bars.length / 2))
                          ? 'var(--color-brand-blue-500)'
                          : '#777984'
                      }
                      tabIndex={0}
                      role="button"
                      aria-label={`${point.label}: ${point.value} ${metricLabel ?? 'actions'}`}
                      onFocus={() => setHoveredBar(index)}
                      onBlur={() => setHoveredBar(null)}
                    >
                      <title>
                        {`${point.label}: ${point.value} ${metricLabel ?? 'actions'}`}
                      </title>
                    </rect>
                    <text
                      x={25 + index * width + (width - 6) / 2}
                      y="140"
                      textAnchor="middle"
                      fill="var(--muted)"
                      fontSize="7"
                    >
                      {/^[0-9]{1,2}\s/.test(point.label)
                        ? point.label.split(' ')[0]
                        : point.label.slice(0, 3)}
                    </text>
                  </g>
                );
              })}
            </svg>
            {hoveredBar !== null && bars[hoveredBar] && (
              <ChartTooltip
                label={bars[hoveredBar].tooltipLabel}
                detail={`${bars[hoveredBar].value} ${metricLabel ?? 'recorded actions'}`}
              />
            )}
          </div>
          {!bars.length && <p className="dashboard-chart-empty">{unavailableMessage ?? (procurementView ? 'No transaction data available' : 'No activity trend data')}</p>}
        </DashboardPanel>
      )}
    </>
  );
}
