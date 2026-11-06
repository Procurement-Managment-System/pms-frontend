import type { DashboardData } from '../types';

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
  const dayCount = Math.round((end - start) / 86400000) + 1;
  const monthCount =
    (last.getUTCFullYear() - first.getUTCFullYear()) * 12 +
    last.getUTCMonth() -
    first.getUTCMonth() +
    1;
  const monthly = dayCount > 31;
  const bucketCount = monthly ? monthCount : dayCount;
  const boundaries = Array.from({ length: bucketCount + 1 }, (_, index) => {
    if (index === 0) return start;
    if (index === bucketCount) return end + 86400000;
    return monthly
      ? Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1)
      : start + index * 86400000;
  });
  const buckets = boundaries.slice(0, bucketCount).map((boundary) => {
    const label = new Date(boundary).toLocaleDateString('en-GB', {
      timeZone: 'UTC',
      month: 'short',
      ...(monthly ? {} : { day: 'numeric' }),
    });
    return { label, tooltipLabel: label, value: 0 };
  });
  for (const point of points) {
    const timestamp = activityPointDate(point, to);
    if (!Number.isFinite(timestamp) || timestamp < start || timestamp >= end + 86400000) continue;
    const index = boundaries.findIndex(
      (boundary, index) => index < bucketCount && timestamp >= boundary && timestamp < boundaries[index + 1]!,
    );
    if (index >= 0) buckets[index]!.value += point.value;
  }
  return buckets;
}
