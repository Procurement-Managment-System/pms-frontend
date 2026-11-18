import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LuPlus } from 'react-icons/lu';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Button } from './Button.tsx';

describe('Button', () => {
  it('calls onClick when pressed', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('can be a submit button', () => {
    render(<Button type="submit">Submit</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('shows a busy state and blocks clicks while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Submitting
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Submitting' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps icons out of the accessible name', () => {
    render(<Button iconStart={<LuPlus data-testid="icon" />}>New requisition</Button>);
    expect(screen.getByRole('button', { name: 'New requisition' })).toBeInTheDocument();
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it.each(['primary', 'secondary', 'outline', 'danger', 'ghost'] as const)(
    'renders the %s variant with token classes only',
    (variant) => {
      render(<Button variant={variant}>Action</Button>);
      expect(screen.getByRole('button').className).not.toMatch(/#[0-9a-f]{3,6}|-\[/i);
    },
  );

  it('uses the 40px and 32px control heights', () => {
    const { rerender } = render(<Button>Action</Button>);
    expect(screen.getByRole('button').className).toContain('h-(--control-height-md)');
    rerender(<Button size="sm">Action</Button>);
    expect(screen.getByRole('button').className).toContain('h-(--control-height-sm)');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <div>
        <Button>Primary</Button>
        <Button variant="outline" iconStart={<LuPlus />}>
          With icon
        </Button>
        <Button loading>Loading</Button>
        <Button disabled>Disabled</Button>
      </div>,
    );
    await expectNoA11yViolations(container);
  });
});
