import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVE_REFRESH_MS, useVisiblePolling } from './useVisiblePolling.ts';

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('useVisiblePolling', () => {
  beforeEach(() => { vi.useFakeTimers(); setHidden(false); });
  afterEach(() => { vi.useRealTimers(); setHidden(false); });

  it('polls every two minutes while the tab is visible', () => {
    const refresh = vi.fn();
    renderHook(() => useVisiblePolling(refresh));
    vi.advanceTimersByTime(LIVE_REFRESH_MS - 1);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not poll a hidden tab and catches up when it is shown again', () => {
    const refresh = vi.fn();
    renderHook(() => useVisiblePolling(refresh));
    setHidden(true);
    vi.advanceTimersByTime(LIVE_REFRESH_MS * 3);
    expect(refresh).not.toHaveBeenCalled();
    setHidden(false);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not refresh on a quick tab switch', () => {
    const refresh = vi.fn();
    renderHook(() => useVisiblePolling(refresh));
    setHidden(true);
    vi.advanceTimersByTime(5_000);
    setHidden(false);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    const refresh = vi.fn();
    renderHook(() => useVisiblePolling(refresh, LIVE_REFRESH_MS, false));
    vi.advanceTimersByTime(LIVE_REFRESH_MS * 2);
    expect(refresh).not.toHaveBeenCalled();
  });
});
