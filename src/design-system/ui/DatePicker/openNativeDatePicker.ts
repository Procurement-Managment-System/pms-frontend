/**
 * Make existing native date fields clickable across their full width.
 * Delegation covers legacy fields, shared controls, dialogs and public portals.
 * Keep native keyboard entry, validation, min/max, disabled and readonly semantics.
 */
export function openNativeDatePicker(event: MouseEvent) {
  const input = event.target;
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    !(input instanceof HTMLInputElement) ||
    !['date', 'datetime-local', 'month', 'week', 'time'].includes(input.type) ||
    input.matches(':disabled') ||
    input.readOnly ||
    typeof input.showPicker !== 'function'
  )
    return;
  try {
    input.showPicker();
    // Avoid invoking the native icon action a second time.
    event.preventDefault();
  } catch {
    // Browsers without picker support or user activation retain their normal behavior.
  }
}
