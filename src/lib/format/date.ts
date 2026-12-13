import { MISSING } from './money.ts';

/** Dates are shown in Kampala time, whatever the viewer's computer is set to. */
export const TIME_ZONE = 'Africa/Kampala';

type DateValue = string | number | Date | null | undefined;

interface DateOptions {
  /** Shown when there is no date or it cannot be read (default `—`). */
  missing?: string;
}

const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: TIME_ZONE,
});
const time = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TIME_ZONE,
});
const greetingHour = new Intl.DateTimeFormat('en', {
  hour: 'numeric',
  hourCycle: 'h23',
  timeZone: TIME_ZONE,
});

/** Reads an API date. A bare `YYYY-MM-DD` is a calendar day, not midnight UTC. */
export function toDate(value: DateValue): Date | null {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    value = `${value}T12:00:00+03:00`;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const businessDate = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: TIME_ZONE,
});

/** A date for API filters and date inputs, using the Kampala calendar. */
export function kampalaDate(value: DateValue): string {
  const date = toDate(value);
  if (!date) return '';
  const parts = businessDate.formatToParts(date);
  const field = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${field('year')}-${field('month')}-${field('day')}`;
}

export function todayInKampala(): string {
  return kampalaDate(Date.now());
}

/** `18 Nov 2026`. */
export function formatDate(value: DateValue, { missing = MISSING }: DateOptions = {}): string {
  const date = toDate(value);
  return date ? day.format(date) : missing;
}

/** `18 Nov 2026, 09:14`. */
export function formatDateTime(value: DateValue, { missing = MISSING }: DateOptions = {}): string {
  const date = toDate(value);
  return date ? `${day.format(date)}, ${time.format(date)}` : missing;
}

/** `09:14`. */
export function formatTime(value: DateValue, { missing = MISSING }: DateOptions = {}): string {
  const date = toDate(value);
  return date ? time.format(date) : missing;
}

/** A time-of-day greeting based on Kampala local time. */
export function formatGreeting(value: DateValue, name?: string): string {
  const date = toDate(value);
  const hour = date ? Number(greetingHour.format(date)) : 0;
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = name?.trim().split(/\s+/)[0];
  return firstName ? `${greeting}, ${firstName}` : greeting;
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];
const relative = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });

/** `3 hours ago`, `yesterday`, `just now`. `now` is for tests. */
export function formatRelative(
  value: DateValue,
  { missing = MISSING, now = Date.now() }: DateOptions & { now?: number } = {},
): string {
  const date = toDate(value);
  if (!date) return missing;
  const seconds = Math.round((date.getTime() - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}
