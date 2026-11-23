import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { BudgetHolderPurchaseOrdersPage } from './BudgetHolderPurchaseOrdersPage.tsx';

it('shows the scoped-access gap without sample records or order actions', () => {
  render(<BudgetHolderPurchaseOrdersPage />);
  expect(screen.getByRole('heading', { name: 'Purchase orders' })).toBeVisible();
  expect(screen.getByText(/purchase orders are unavailable/i)).toBeVisible();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
