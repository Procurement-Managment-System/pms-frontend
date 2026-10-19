import type { DashboardData } from '../../../types';

type ActivityPoint = DashboardData['activity']['points'][number];
export interface ActivityBucket {
  label: string;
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
  const first = new Date(start);
  const last = new Date(end);
  const spansYears = first.getUTCFullYear() !== last.getUTCFullYear();
  const buckets: ActivityBucket[] = [];
  const monthIndex = new Map<string, number>();
  const cursor = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
  while (cursor.getTime() <= end) {
    monthIndex.set(`${cursor.getUTCFullYear()}-${cursor.getUTCMonth()}`, buckets.length);
    buckets.push({
      label: cursor.toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        month: 'short',
        ...(spansYears ? { year: '2-digit' as const } : {}),
      }),
      tooltipLabel: cursor.toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        month: 'long',
        year: 'numeric',
      }),
      value: 0,
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  for (const point of points) {
    const timestamp = activityPointDate(point, to);
    if (timestamp < start || timestamp > end + 86400000 - 1 || !Number.isFinite(timestamp))
      continue;
    const date = new Date(timestamp);
    const index = monthIndex.get(`${date.getUTCFullYear()}-${date.getUTCMonth()}`);
    if (index !== undefined) buckets[index].value += point.value;
  }
  return buckets;
}
