/** Joins class names, skipping empty, false, null and undefined values. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
