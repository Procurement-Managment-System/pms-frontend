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
