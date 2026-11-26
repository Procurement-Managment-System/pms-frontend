/** A percentage rounded to one decimal place (15.485869… → 15.5), or null when unknown. */
export function roundPercent(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round(value * 10) / 10;
}
