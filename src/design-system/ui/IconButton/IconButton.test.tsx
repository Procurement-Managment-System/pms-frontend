import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LuPencil } from 'react-icons/lu';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { IconButton } from './IconButton.tsx';

describe('IconButton', () => {
  it('is named by its aria-label', async () => {
    const onClick = vi.fn();
    render(<IconButton icon={<LuPencil />} aria-label="Edit item" onClick={onClick} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit item' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('blocks clicks while loading', async () => {
    const onClick = vi.fn();
    render(<IconButton icon={<LuPencil />} aria-label="Edit item" loading onClick={onClick} />);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });

  it('is square', () => {
    render(<IconButton icon={<LuPencil />} aria-label="Edit item" size="sm" />);
    expect(screen.getByRole('button').className).toContain('size-(--control-height-sm)');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<IconButton icon={<LuPencil />} aria-label="Edit item" />);
    await expectNoA11yViolations(container);
  });
});
