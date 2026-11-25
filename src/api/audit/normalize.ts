/** Small readers for backend answers: a missing or wrongly typed field becomes empty, never invented. */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
export const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
export const text = (value: unknown): string | null =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null;
