import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { emitToast } from '../../hooks/useToast.ts';
import { ToastViewport } from './ToastViewport.tsx';

describe('ToastViewport', () => {
  it('announces a success message', () => {
    render(<ToastViewport />);
    act(() => emitToast('PR-0044 rejected.'));
    expect(screen.getByRole('status')).toHaveTextContent('PR-0044 rejected.');
  });

  it('announces an error message as an alert', () => {
    render(<ToastViewport />);
    act(() => emitToast('The request could not be approved.', 'error'));
    expect(screen.getByRole('alert')).toHaveTextContent('The request could not be approved.');
  });

  it('is not a <div>, so the app shell’s `.app > div` layout rules cannot stretch it', () => {
    render(<ToastViewport />);
    act(() => emitToast('Saved.'));
    expect(screen.getByRole('status').tagName).not.toBe('DIV');
  });
});
