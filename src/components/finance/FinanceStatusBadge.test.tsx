import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { FinanceStatusBadge } from './FinanceStatusBadge.tsx';

it('keeps Finance labels and tones when using the shared badge', () => {
  render(
    <>
      <FinanceStatusBadge status="Within Budget" />
      <FinanceStatusBadge status="Over Budget" className="review-status" />
    </>,
  );

  expect(screen.getByText('Within Budget')).toHaveClass('bg-success-bg');
  const overBudget = screen.getByText('Over Budget');
  expect(overBudget).toHaveClass('bg-danger-bg');
  expect(overBudget).toHaveClass('review-status');
});
