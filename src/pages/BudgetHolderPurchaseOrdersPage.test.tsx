import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { budgetHolderOrdersApi, type BudgetHolderOrder } from '../api/budgets/budgetHolderOrders.ts';
import { BudgetHolderPurchaseOrdersPage } from './BudgetHolderPurchaseOrdersPage.tsx';

const order: BudgetHolderOrder = {
  id: 62, requisition: 31, reference: 'PO-000062', title: 'Microscope servicing',
  supplier_name: 'Laboratory Supplies', total: '275000.00', currency: 'UGX',
  status: 'DISPATCHED', receiving_status: 'NOT_RECEIVED', expected_delivery_date: '2026-11-25',
};

afterEach(() => vi.restoreAllMocks());

it('lists scoped orders and opens a read-only detail drawer', async () => {
  const list = vi.spyOn(budgetHolderOrdersApi, 'list').mockResolvedValue({ count: 1, results: [order] });
  vi.spyOn(budgetHolderOrdersApi, 'get').mockResolvedValue({
    ...order, delivery_address: 'Science Building', terms: 'Pay on delivery', dispatched_at: '2026-11-23T09:00:00Z',
    lines: [{ name: 'Microscope service', details: 'Annual calibration', quantity: 1, unit: 'job', unit_price: '275000.00', total: '275000.00' }],
  });
  render(<BudgetHolderPurchaseOrdersPage />);

  expect(screen.getByRole('heading', { name: 'Purchase orders' })).toBeVisible();
  expect(await screen.findByText('PO-000062')).toBeVisible();
  expect(list).toHaveBeenCalledWith({ page: 1, search: '', receivingStatus: '' }, expect.any(AbortSignal));

  await userEvent.click(screen.getByRole('button', { name: 'View PO-000062' }));
  const drawer = await screen.findByRole('dialog', { name: 'PO-000062' });
  expect(await within(drawer).findByText('Science Building')).toBeVisible();
  expect(within(drawer).getByText('Microscope service')).toBeVisible();
  expect(within(drawer).getByText('1 job')).toBeVisible();
  expect(within(drawer).queryByRole('button', { name: /dispatch|approve|edit/i })).not.toBeInTheDocument();
});

it('shows the server error without sample records or order actions', async () => {
  vi.spyOn(budgetHolderOrdersApi, 'list').mockRejectedValue(new Error('Purchase orders are unavailable.'));
  render(<BudgetHolderPurchaseOrdersPage />);
  expect(await screen.findByText('Purchase orders are unavailable.')).toBeVisible();
  expect(screen.queryByRole('button', { name: /^View PO-/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /dispatch|approve|edit/i })).not.toBeInTheDocument();
});
