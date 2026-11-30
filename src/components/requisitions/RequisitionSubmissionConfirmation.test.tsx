import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RequisitionSubmissionConfirmation } from './RequisitionSubmissionConfirmation.tsx';

it('shows the request number, what was asked for and the next actions', async () => {
  const onView = vi.fn();
  render(
    <RequisitionSubmissionConfirmation
      requestId={19}
      title="class room needs"
      itemCount={3}
      category="Teaching Aids and Toys (Goods)"
      items={[
        { name: 'Abacus', amount: 10, unit: 'Each' },
        { name: 'Chalk', amount: 5, unit: 'Box' },
        { name: 'Wall charts', amount: 4, unit: 'Each' },
      ]}
      requiredDate="2026-12-15"
      emergency
      onView={onView}
      onCreateAnother={vi.fn()}
      onBack={vi.fn()}
    />,
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Requisition submitted' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy REQ-0019' })).toBeVisible();
  expect(screen.getByText('Pending approval')).toBeVisible();
  expect(screen.getByText('Items (3)')).toBeVisible();
  expect(screen.getByText('Abacus, Chalk and 1 more')).toBeVisible();
  expect(screen.getByText('Emergency')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'View requisition' }));
  expect(onView).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Create another' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Back to requests' })).toBeVisible();
});
