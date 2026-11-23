import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';

export type EmergencyDueState = {
  daysRemaining: number;
  label: string;
  tone: 'amber' | 'red' | 'overdue';
};

const timeZone = 'Africa/Kampala';

function localCalendarDay(date: Date) {
  const values = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => values.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function emergencyDueState(requiredDate?: string | null, now = new Date()): EmergencyDueState | null {
  if (!requiredDate || !/^\d{4}-\d{2}-\d{2}$/.test(requiredDate)) return null;
  const dueDay = Date.parse(`${requiredDate}T00:00:00Z`);
  const todayDay = Date.parse(`${localCalendarDay(now)}T00:00:00Z`);
  if (!Number.isFinite(dueDay) || !Number.isFinite(todayDay)) return null;

  const daysRemaining = Math.round((dueDay - todayDay) / 86_400_000);
  if (daysRemaining < 0) {
    const daysOverdue = Math.abs(daysRemaining);
    return {
      daysRemaining,
      label: `Overdue by ${daysOverdue} day${daysOverdue === 1 ? '' : 's'}`,
      tone: 'overdue',
    };
  }
  if (daysRemaining === 0) return { daysRemaining, label: 'Due today', tone: 'red' };
  return {
    daysRemaining,
    label: `Due in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`,
    tone: 'amber',
  };
}

export function formatEmergencyNeededBy(requiredDate?: string | null) {
  if (!requiredDate || !/^\d{4}-\d{2}-\d{2}$/.test(requiredDate)) return 'Date unavailable';
  const date = new Date(`${requiredDate}T12:00:00+03:00`);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone,
  }).format(date);
}

export function isAwaitingExecutiveDecision(record: RequisitionRecord) {
  return record.status === 'SUBMITTED' && (
    record.can_review === true || /cfo|executive|financial director/i.test(record.current_level_name ?? '')
  );
}
