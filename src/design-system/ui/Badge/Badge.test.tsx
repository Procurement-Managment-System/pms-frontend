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

  it.each([
    ['Approved', 'status-pill-approved', 'text-success-text'],
    ['Pending approval', 'status-pill-pending', 'text-warning-text'],
    ['Under review', 'status-pill-review', 'text-brand-700'],
    ['In review', 'status-pill-review', 'text-brand-700'],
    ['For Review', 'status-pill-review', 'text-brand-700'],
    ['Rejected', 'status-pill-rejected-returned', 'text-danger-text'],
    ['Returned for revision', 'status-pill-rejected-returned', 'text-danger-text'],
  ])('standardizes the %s status', (label, statusClass, toneClass) => {
    const { container } = render(<Badge>{label}</Badge>);
    const badge = container.querySelector('span')!;
    expect(badge).toHaveClass('status-pill-standardized', statusClass, toneClass);
    expect(badge.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Badge tone="danger">Declined</Badge>);
    await expectNoA11yViolations(container);
  });
});
