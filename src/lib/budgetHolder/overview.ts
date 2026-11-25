import type { NotificationRecord } from '../../api/activity/notificationsModel.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { CHART_COLOURS } from '../chart/colours.ts';

/** Status groups for a Budget Holder's scoped requests. Every status belongs to exactly one group. */
export type RequestStatusGroup = 'awaiting' | 'other-approvers' | 'approved' | 'returned' | 'rejected' | 'other';

type Status = Pick<RequisitionRecord, 'status' | 'can_review'>;

const approvedStatuses = new Set(['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED']);

export const requestStatusGroups: { key: RequestStatusGroup; label: string; colour: string }[] = [
  { key: 'awaiting', label: 'Awaiting you', colour: CHART_COLOURS.amber },
  { key: 'other-approvers', label: 'With other approvers', colour: CHART_COLOURS.blue },
  { key: 'approved', label: 'Approved', colour: CHART_COLOURS.green },
  { key: 'returned', label: 'Returned', colour: CHART_COLOURS.purple },
  { key: 'rejected', label: 'Rejected', colour: CHART_COLOURS.coral },
  { key: 'other', label: 'Other', colour: CHART_COLOURS.lilac },
];

export function requestStatusGroup(record: Status): RequestStatusGroup {
  if (record.status === 'SUBMITTED') return record.can_review ? 'awaiting' : 'other-approvers';
  if (approvedStatuses.has(record.status)) return 'approved';
  if (record.status === 'RETURNED_FOR_REVISION' || record.status === 'RETURNED') return 'returned';
  if (record.status === 'REJECTED') return 'rejected';
  return 'other';
}

/** Requests waiting for this Budget Holder's decision. */
export const isAwaitingHolder = (record: Status) => requestStatusGroup(record) === 'awaiting';

/** Counts per group; "Other" is listed only when it is not empty, so the legend always adds up. */
export function requestStatusCounts(records: Status[]) {
  const counts = new Map<RequestStatusGroup, number>(requestStatusGroups.map(({ key }) => [key, 0]));
  for (const record of records) {
    const key = requestStatusGroup(record);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return requestStatusGroups
    .filter(({ key }) => key !== 'other' || (counts.get(key) ?? 0) > 0)
    .map((group) => ({ ...group, value: counts.get(group.key) ?? 0 }));
}

/**
 * Budget usage alerts. The backend sends them with event `budget_exhaustion`. Alerts stored
 * before that change carry event `general` and `related_type` `configuration.BudgetItem`, so
 * that pair is still accepted as a fallback.
 */
export function isBudgetAlert(notification: Pick<NotificationRecord, 'event' | 'related_type'>) {
  if (notification.event === 'budget_exhaustion') return true;
  const legacyEvent = !notification.event || notification.event === 'general';
  return legacyEvent && notification.related_type.trim().toLowerCase() === 'configuration.budgetitem';
}

/** An API decimal string as whole cents, without floating point. */
export function toCents(value: string | number | null | undefined): bigint | null {
  const match = /^(-?)(\d+)(?:\.(\d{1,2})\d*)?$/.exec(String(value ?? '').trim());
  if (!match) return null;
  const cents = BigInt(match[2]) * 100n + BigInt((match[3] ?? '').padEnd(2, '0'));
  return match[1] ? -cents : cents;
}

/** Cents back to a decimal string ("1250000.50"). */
export function fromCents(cents: bigint): string {
  const sign = cents < 0n ? '-' : '';
  const absolute = cents < 0n ? -cents : cents;
  return `${sign}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

/** (committed + spent) / allocated as a percentage with one decimal, rounded half up. */
export function usedPercent(spent: string, committed: string, allocated: string): number | null {
  const [s, c, a] = [toCents(spent), toCents(committed), toCents(allocated)];
  if (s == null || c == null || a == null || a <= 0n) return null;
  const tenths = ((s + c) * 1000n * 2n + a) / (a * 2n);
  return Number(tenths) / 10;
}

/** The `?status=` filter on Request Review, when it names a known group. */
export function parseRequestStatusGroup(value: string | null | undefined): RequestStatusGroup | null {
  return requestStatusGroups.find(({ key }) => key === value)?.key ?? null;
}

export const requestStatusLabel = (key: RequestStatusGroup) =>
  requestStatusGroups.find((group) => group.key === key)?.label ?? key;
