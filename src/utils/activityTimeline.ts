import type { DashboardData } from '../types';

type ActivityPoint = DashboardData['activity']['points'][number];
export interface ActivityBucket {
  label: string;
  axisLabel?: string;
  tooltipLabel: string;
  value: number;
}

export function activityPointDate(point: ActivityPoint, end: string): number {
  if (point.date) return Date.parse(point.date);
  if (/\d{4}/.test(point.label)) return Date.parse(point.label);
  const year = Number(end.slice(0, 4));
  const inferred = new Date(`${point.label} ${year}`);
  if (inferred.getTime() > Date.parse(end) + 86400000 - 1) inferred.setFullYear(year - 1);
  return inferred.getTime();
}

export function buildActivityTimeline(
  points: ActivityPoint[],
  from: string,
  to: string,
): ActivityBucket[] {
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return [];
  const duration = end - start + 86400000;
  const first = new Date(start);
  const last = new Date(end);
  const monthCount =
    (last.getUTCFullYear() - first.getUTCFullYear()) * 12 +
    last.getUTCMonth() -
    first.getUTCMonth() +
    1;
  const monthly = monthCount === 6;
  const wholeDays = duration / 86400000;
  const daily = duration >= 6 * 86400000;
  const boundaries = Array.from({ length: 7 }, (_, index) => {
    if (index === 0) return start;
    if (index === 6) return end + 86400000;
    return monthly
      ? Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1)
      : start + (daily ? Math.floor((wholeDays * index) / 6) * 86400000 : (duration * index) / 6);
  });
  const format = (timestamp: number, options: Intl.DateTimeFormatOptions) =>
    new Date(timestamp).toLocaleString('en-GB', { timeZone: 'UTC', ...options });
  const buckets = boundaries.slice(0, 6).map((boundary, index) => ({
    // The line chart spans the selected range; interval captions remain separate
    // so the final bucket's starting date is not mistaken for the range end.
    axisLabel: index === 0 || index === 5
      ? format(index === 0 ? start : end, {
          day: 'numeric',
          month: 'short',
          ...(first.getUTCFullYear() !== last.getUTCFullYear() ? { year: 'numeric' } : {}),
        })
      : undefined,
    label: format(
      boundary,
      monthly
        ? { month: 'short', year: '2-digit' }
        : {
            day: 'numeric',
            month: 'short',
            ...(duration < 6 * 86400000 ? { hour: '2-digit', minute: '2-digit' } : {}),
          },
    ),
    tooltipLabel: `${format(boundary, { dateStyle: 'medium', ...(daily ? {} : { timeStyle: 'short' }) })} – ${format(boundaries[index + 1]! - 1, { dateStyle: 'medium', ...(daily ? {} : { timeStyle: 'short' }) })}`,
    value: 0,
  }));
  for (const point of points) {
    const timestamp = activityPointDate(point, to);
    if (!Number.isFinite(timestamp) || timestamp < start || timestamp >= end + 86400000) continue;
    const index = boundaries.findIndex(
      (boundary, index) => index < 6 && timestamp >= boundary && timestamp < boundaries[index + 1]!,
    );
    if (index >= 0) buckets[index]!.value += point.value;
  }
  return buckets;
}
