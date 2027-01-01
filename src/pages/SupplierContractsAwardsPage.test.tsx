import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { SupplierContractsAwardsPage } from './SupplierContractsAwardsPage.tsx';
import { supplierPortalApi, type SupplierContract } from '../api/supplierPortal.ts';
import { download } from '../api/client.ts';

vi.mock('../api/client.ts', async (original) => ({ ...(await original<object>()), download: vi.fn() }));

const contract: SupplierContract = {
  id: 1, reference: 'CT-2026-00001', title: 'Aerobics (Academic)', kind: 'SERVICES', value: '1000000.00', currency: 'UGX',
  start_date: '2027-01-01', end_date: '2030-01-31', notice_days: 30, description: 'Daily sessions', obligations: 'Attendance sheets',
  status: 'APPROVED', display_status: 'Scheduled', requisition: 15, award: 2, award_reference: 'AWD-0002',
  milestones: [{ id: 1, title: 'Term 1 training', due_date: '2027-01-01', obligation: '', amount: '400000.00', completed_at: null }],
  documents: [{ id: 9, title: 'Signed agreement', uploaded_at: '2026-12-31T08:31:00Z' }],
  supplier_acknowledged_at: null, supplier_acknowledgement_note: '',
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(supplierPortalApi, 'awards').mockResolvedValue([
    { id: 2, reference: 'AWD-0002', status: 'FINALIZED', outcome: 'AWARDED', solicitation: 4, requisition: 15 } as never,
  ]);
  vi.spyOn(supplierPortalApi, 'contracts').mockResolvedValue([contract]);
  vi.spyOn(supplierPortalApi, 'contract').mockResolvedValue(contract);
});

it('lists approved contracts beside awards and lets the supplier acknowledge one', async () => {
  const acknowledged = { ...contract, supplier_acknowledged_at: '2026-12-31T10:00:00Z', supplier_acknowledgement_note: 'Starting Monday' };
  const acknowledge = vi.spyOn(supplierPortalApi, 'acknowledgeContract').mockResolvedValue(acknowledged);
  render(<SupplierContractsAwardsPage />);

  expect(await screen.findByText('CT-2026-00001')).toBeVisible();
  expect(screen.getByText('1 awaiting your acknowledgement')).toBeVisible();
  expect(screen.getByRole('button', { name: /Contracts \(1\)/ })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'View CT-2026-00001' }));
  const dialog = await screen.findByRole('dialog', { name: 'Contract CT-2026-00001' });
  expect(within(dialog).getByText('Term 1 training')).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Download' }));
  expect(download).toHaveBeenCalledWith('/api/suppliers/me/contracts/1/documents/9/download/', 'Signed agreement');

  fireEvent.change(within(dialog).getByLabelText(/Note to GreenHill/), { target: { value: 'Starting Monday' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Acknowledge contract' }));
  await waitFor(() => expect(acknowledge).toHaveBeenCalledWith(1, 'Starting Monday'));
  expect(await within(dialog).findByText(/You acknowledged this contract/)).toBeVisible();
  expect(screen.getByText('All acknowledged')).toBeVisible();
});

it('shows the contract on its award', async () => {
  vi.spyOn(supplierPortalApi, 'award').mockResolvedValue(
    { id: 2, reference: 'AWD-0002', status: 'FINALIZED', outcome: 'AWARDED', solicitation: 4, requisition: 15, purchase_order: null } as never,
  );
  render(<SupplierContractsAwardsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View AWD-0002' }));
  const dialog = await screen.findByRole('dialog', { name: 'Award AWD-0002' });
  expect(within(dialog).getByText('UGX 1,000,000')).toBeVisible();
});
