export const EMERGENCY_WINDOW_DAYS = 3;
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Kampala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function requisitionToday(now = new Date()): string {
  const parts = dateFormatter.formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function calendarDay(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const day = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === value ? day : NaN;
}

export function requiredDateError(value: string, now = new Date()): string | undefined {
  if (!value) return 'Choose when you need this request.';
  if (!Number.isFinite(calendarDay(value))) return 'Choose a valid date.';
  if (calendarDay(value) < calendarDay(requisitionToday(now)))
    return 'Choose today or a future date.';
}

export function urgencyForDate(value: string, now = new Date()): 'normal' | 'emergency' | null {
  if (requiredDateError(value, now)) return null;
  const days = (calendarDay(value) - calendarDay(requisitionToday(now))) / 86_400_000;
  return days <= EMERGENCY_WINDOW_DAYS ? 'emergency' : 'normal';
}
