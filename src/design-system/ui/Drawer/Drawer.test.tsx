import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Drawer } from './Drawer.tsx';

describe('Drawer', () => {
  it('opens as a named modal panel on the right', () => {
    render(
      <Drawer open onClose={vi.fn()} title="Contract details">
        <p>Body</p>
      </Drawer>,
    );
    const panel = screen.getByRole('dialog', { name: 'Contract details' });
    expect(panel.className).toContain('ms-auto');
    expect(panel.className).toContain('h-dvh');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <Drawer open onClose={vi.fn()} title="Filters" description="Narrow the list.">
        <p>Body</p>
      </Drawer>,
    );
    await expectNoA11yViolations(container);
  });
});
