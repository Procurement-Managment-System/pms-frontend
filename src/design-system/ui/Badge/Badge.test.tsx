import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Badge } from './Badge.tsx';

describe('Badge', () => {
  it('shows its text', () => {
    render(<Badge tone="warning">Pending</Badge>);
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it.each([
    ['success', 'text-success-text'],
    ['warning', 'text-warning-text'],
    ['danger', 'text-danger-text'],
    ['info', 'text-info-text'],
    ['brand', 'text-brand-700'],
    ['neutral', 'text-muted'],
  ] as const)('uses the %s tokens', (tone, expected) => {
    render(<Badge tone={tone}>Label</Badge>);
    expect(screen.getByText('Label').className).toContain(expected);
  });

  it('keeps the dot decorative', () => {
    const { container } = render(
      <Badge tone="success" dot>
        Approved
      </Badge>,
    );
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toHaveTextContent(/^Approved$/);
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Badge tone="danger">Declined</Badge>);
    await expectNoA11yViolations(container);
  });
});
