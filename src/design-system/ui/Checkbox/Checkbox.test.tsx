import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Checkbox } from './Checkbox.tsx';

describe('Checkbox', () => {
  it('toggles when its label is clicked', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Urgent request" onChange={onChange} />);
    await userEvent.click(screen.getByText('Urgent request'));
    expect(screen.getByRole('checkbox', { name: 'Urgent request' })).toBeChecked();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('supports the "some selected" state', () => {
    render(<Checkbox aria-label="Select all rows" indeterminate />);
    const box = screen.getByRole('checkbox', { name: 'Select all rows' }) as HTMLInputElement;
    expect(box.indeterminate).toBe(true);
  });

  it('describes itself with its description', () => {
    render(<Checkbox label="Notify me" description="Email when the status changes." />);
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription(
      'Email when the status changes.',
    );
  });

  it('cannot be changed when disabled', async () => {
    render(<Checkbox label="Locked" disabled />);
    await userEvent.click(screen.getByText('Locked'));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <Checkbox label="Urgent request" description="Skips the queue." />,
    );
    await expectNoA11yViolations(container);
  });
});
