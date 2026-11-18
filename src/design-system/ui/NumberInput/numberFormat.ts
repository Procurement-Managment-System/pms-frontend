/** Formats a number with thousands separators: 2800000 -> "2,800,000". */
export function formatNumber(value: number | null, decimals = 0): string {
  if (value === null || Number.isNaN(value)) return '';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Reads what someone typed: "2,800,000" -> 2800000, "" -> null, "abc" -> null. */
export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/[,\s]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** Keeps a value inside min/max and rounds it to the allowed decimals. */
export function clampNumber(
  value: number | null,
  { min, max, decimals = 0 }: { min?: number; max?: number; decimals?: number },
) {
  if (value === null) return null;
  let next = value;
  if (min !== undefined) next = Math.max(min, next);
  if (max !== undefined) next = Math.min(max, next);
  const factor = 10 ** decimals;
  return Math.round(next * factor) / factor;
}
