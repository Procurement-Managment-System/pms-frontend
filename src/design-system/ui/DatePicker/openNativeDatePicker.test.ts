import { describe, expect, it, vi } from 'vitest';
import { openNativeDatePicker } from './openNativeDatePicker.ts';

function field(type = 'date') {
  const input = document.createElement('input');
  input.type = type;
  const showPicker = vi.fn();
  Object.defineProperty(input, 'showPicker', { value: showPicker });
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'target', { value: input });
  return { input, event, showPicker };
}

describe('full-field native date picker', () => {
  it.each(['date', 'datetime-local', 'month', 'week', 'time'])(
    'opens %s on a field click',
    (type) => {
      const { event, showPicker } = field(type);
      openNativeDatePicker(event);
      expect(showPicker).toHaveBeenCalledOnce();
      expect(event.defaultPrevented).toBe(true);
    },
  );

  it('keeps disabled, readonly, other inputs and unavailable browsers unchanged', () => {
    const disabled = field();
    disabled.input.disabled = true;
    const readonly = field();
    readonly.input.readOnly = true;
    for (const item of [disabled, readonly, field('text')]) {
      openNativeDatePicker(item.event);
      expect(item.showPicker).not.toHaveBeenCalled();
      expect(item.event.defaultPrevented).toBe(false);
    }
    const unsupported = field();
    unsupported.showPicker.mockImplementation(() => {
      throw new Error('Unsupported');
    });
    openNativeDatePicker(unsupported.event);
    expect(unsupported.event.defaultPrevented).toBe(false);
  });
});
