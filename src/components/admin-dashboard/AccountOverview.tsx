import type { DashboardData } from '../../types';
import { DashboardPanel } from '../dashboard/index.ts';
import { useState } from 'react';
import { ChartTooltip } from './ChartTooltip.tsx';
import { CHART_COLOURS } from '../../lib/chart/colours.ts';

export function AccountOverview({ stats, procurementView = false, procurementApprovedCount = null, title, segmentsOverride, centerValue, centerLabel, unitLabel = 'users' }: { stats: DashboardData['stats']; procurementView?: boolean; procurementApprovedCount?: number | null; title?: string; segmentsOverride?: { label: string; value: number; color: string }[]; centerValue?: string | number; centerLabel?: string; unitLabel?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const segments = segmentsOverride ?? [
    { label: 'Active', value: stats.activeUsers, color: CHART_COLOURS.green },
    { label: 'Pending', value: stats.pendingActivation, color: CHART_COLOURS.amber },
    { label: 'Inactive', value: stats.inactiveUsers, color: CHART_COLOURS.coral },
  ];
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <DashboardPanel title={title ?? (procurementView ? 'Procurement KPIs' : 'Account overview')} className="dashboard-account-card">
      {!procurementView && !segmentsOverride && <p className="dashboard-panel-note">Account status distribution</p>}
      <div
        className="dashboard-account-chart dashboard-chart-interactive"
        onPointerLeave={() => setHovered(null)}
      >
        <svg
          viewBox="0 0 180 180"
          role="img"
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - bounds.left) / bounds.width) * 180 - 90;
            const y = ((event.clientY - bounds.top) / bounds.height) * 180 - 90;
            if (!total || Math.hypot(x, y) < 48 || Math.hypot(x, y) > 76) {
              setHovered(null);
              return;
            }
            const fraction =
              ((Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
            let running = 0;
            setHovered(
              segments.findIndex((segment) => {
                running += segment.value / total;
                return fraction < running;
              }),
            );
          }}
          aria-label={procurementView ? `Approved requisitions ${procurementApprovedCount ?? 'unavailable'}` : segments
            .map((segment) => `${segment.value} ${segment.label.toLowerCase()} ${unitLabel}`)
            .join(', ')}
        >
          <circle cx="90" cy="90" r={radius} fill="none" stroke="var(--table)" strokeWidth="24" />
          {!procurementView && segments.map((segment, index) => {
            const length = total ? (segment.value / total) * circumference : 0;
            const currentOffset = offset;
            offset += length;
            return (
              <circle
                key={segment.label}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={hovered === index ? 28 : 24}
                tabIndex={segment.value ? 0 : undefined}
                role="button"
                aria-label={`${segment.label}: ${segment.value} ${unitLabel}`}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(null)}
                strokeDasharray={`${length} ${circumference}`}
                strokeDashoffset={-currentOffset}
                transform="rotate(-90 90 90)"
              />
            );
          })}
          <text x="90" y="88" textAnchor="middle" className="dashboard-donut-total">
            {centerValue ?? (procurementView ? procurementApprovedCount ?? '—' : stats.totalUsers)}
          </text>
          <text x="90" y="107" textAnchor="middle" className="dashboard-donut-label">
            {centerLabel ?? (procurementView ? 'Approved reqs.' : 'total users')}
          </text>
        </svg>
        {!procurementView && hovered !== null && segments[hovered] && (
          <ChartTooltip
            label={segments[hovered].label}
            detail={`${segments[hovered].value} ${unitLabel} · ${total ? ((segments[hovered].value / total) * 100).toFixed(1) : 0}%`}
          />
        )}
      </div>
      <div className="dashboard-account-legend">
        {!procurementView && segments.map((segment) => (
          <div key={segment.label}>
            <span>
              <i style={{ background: segment.color }} />
              {segment.label}
            </span>
            <strong>{segment.value}</strong>
          </div>
        ))}
      </div>
    </DashboardPanel>
  );
}
