import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ProcurementContractsPage } from './ProcurementContractsPage.tsx';

const { listApproved, list } = vi.hoisted(() => ({ listApproved: vi.fn(), list: vi.fn() }));
vi.mock('../api/requisitions/requisitions.ts', () => ({ requisitionsApi: { listApproved } }));
vi.mock('../api/procurement/requisitionContracts.ts', () => ({ requisitionContractsApi: { list } }));

const contract = {
  id: 7,
  reference: 'CON-0007',
  title: 'Lab rewiring',
  supplier_name: 'Kampala Facility Works Ltd',
  value: '3000000.00',
  currency: 'UGX',
  status: 'DRAFT',
  display_status: 'Draft',
};

beforeEach(() => {
  listApproved.mockReset().mockResolvedValue([]);
  list.mockReset().mockResolvedValue([]);
});

it('loads the contracts again when a contract is saved elsewhere', async () => {
  render(<ProcurementContractsPage navigate={vi.fn()} />);
  await waitFor(() => expect(list).toHaveBeenCalledTimes(1));
  list.mockResolvedValue([contract]);
  act(() => {
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/contracts/' } }));
  });
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  expect(listApproved).toHaveBeenCalledTimes(2);
});

it('ignores changes to unrelated records', async () => {
  render(<ProcurementContractsPage navigate={vi.fn()} />);
  await waitFor(() => expect(list).toHaveBeenCalledTimes(1));
  act(() => {
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/suppliers/' } }));
  });
  await screen.findByRole('heading', { name: 'Contracts' });
  expect(list).toHaveBeenCalledTimes(1);
});

it('opens straight into the contract form for the request named in the address', async () => {
  window.history.replaceState(null, '', '/create-contract?request=142');
  listApproved.mockResolvedValue([{
    id: 142, title: 'Science lab rewiring', status: 'APPROVED', request_type: 'services', contract: null,
    contract_award: { supplier_id: 9 },
    items: [{ id: 2, catalogue_item: null, custom_name: 'Lab rewiring', quantity: 3, unit: 'Week', item_type: 'services', estimated_unit_cost: '1000000' }],
  }]);
  render(<ProcurementContractsPage navigate={vi.fn()} createMode />);
  expect(await screen.findByRole('heading', { name: 'Prepare contract · REQ-0142' })).toBeVisible();
  expect(screen.getByText('Prepare the service contract for REQ-0142.')).toBeVisible();
  expect(screen.queryByText(/Choose an approved requisition/)).not.toBeInTheDocument();
  window.history.replaceState(null, '', '/');
});
