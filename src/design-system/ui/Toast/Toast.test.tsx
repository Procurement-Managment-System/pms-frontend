import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Toast } from './Toast.tsx';

describe('Toast', () => {
  it('uses a polite status for success and info', () => {
    render(<Toast tone="info">Saved as draft</Toast>);
    expect(screen.getByRole('status')).toHaveTextContent('Saved as draft');
  });

  it('uses an alert for errors', () => {
    render(<Toast tone="error">Could not submit</Toast>);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not submit');
  });

  it('can be dismissed with the close button', async () => {
    const onDismiss = vi.fn();
    render(
      <Toast onDismiss={onDismiss} duration={null}>
        Saved
      </Toast>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <Toast onDismiss={() => {}} duration={null}>
        Requisition submitted
      </Toast>,
    );
    await expectNoA11yViolations(container);
  });
});

describe('Toast timing', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('dismisses itself after the duration', () => {
    const onDismiss = vi.fn();
    render(
      <Toast onDismiss={onDismiss} duration={4000}>
        Saved
      </Toast>,
    );
    act(() => vi.advanceTimersByTime(3999));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('waits while the pointer is over it', () => {
    const onDismiss = vi.fn();
    render(
      <Toast onDismiss={onDismiss} duration={1000}>
        Saved
      </Toast>,
    );
    act(() => {
      screen.getByRole('status').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    act(() => vi.advanceTimersByTime(5000));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('stays open when duration is null', () => {
    const onDismiss = vi.fn();
    render(
      <Toast onDismiss={onDismiss} duration={null}>
        Saved
      </Toast>,
    );
    act(() => vi.advanceTimersByTime(60_000));
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
