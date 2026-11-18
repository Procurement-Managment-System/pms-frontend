/** Keep useful validation guidance while leaving implementation details out of alerts. */
export function readableErrorDetail(value: unknown): string {
  if (typeof value === 'string') {
    if (/csrf/i.test(value))
      return 'Your session needs refreshing. Refresh the page and try again.';
    if (
      /\b(cors|backend|frontend|api|endpoint|traceback|serializer|sql|integrityerror|syntaxerror)\b|\/api\/|\[object Object\]/i.test(
        value,
      )
    )
      return 'This action is unavailable right now. Please try again or contact an administrator.';
    return value.trim();
  }
  const values = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.values(value)
      : [];
  return [...new Set(values.map(readableErrorDetail).filter(Boolean))].slice(0, 3).join(' ');
}
