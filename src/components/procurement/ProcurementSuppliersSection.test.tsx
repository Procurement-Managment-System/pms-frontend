import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { suppliersApi, type StaffSupplier, type StaffSupplierDocument } from '../../api/suppliers.ts';
import { ProcurementSuppliersSection } from './ProcurementSuppliersSection.tsx';

const supplier = (id: number, name: string, status: StaffSupplier['status']): StaffSupplier => ({
  id, name, status, email: `${id}@example.test`, registration_number: `REG-${id}`, tax_id: '', contact_person: `Contact ${id}`,
  phone: '+256 700 000 000', city: 'Kampala', country: 'Uganda',
});
const pending = supplier(21, 'Kampala Office Supplies Ltd', 'PENDING');
const active = supplier(23, 'Jinja Science Supplies', 'ACTIVE');
const documents: StaffSupplierDocument[] = [
  { id: 1, original_name: 'certificate.pdf', document_type: 'REGISTRATION_CERTIFICATE', effective_status: 'VERIFIED' },
  { id: 2, original_name: 'tax.pdf', document_type: 'TAX_CLEARANCE', effective_status: 'PENDING_REVIEW', expiry_date: '2027-06-30' },
];

function setup() {
  vi.spyOn(suppliersApi, 'list').mockResolvedValue([pending, active]);
  vi.spyOn(suppliersApi, 'documents').mockResolvedValue(documents);
  render(<ProcurementSuppliersSection createRequest={0} />);
}

it('filters suppliers by status with counts on the pills', async () => {
  setup();
  expect(await screen.findAllByText('Jinja Science Supplies')).not.toHaveLength(0);
  expect(suppliersApi.list).toHaveBeenCalledWith(false, expect.anything());
  await userEvent.click(screen.getByRole('radio', { name: /Pending review \(1\)/ }));
  expect(screen.queryByText('Jinja Science Supplies')).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Review Kampala Office Supplies Ltd' })).not.toHaveLength(0);
  expect(screen.getAllByText('Showing 1 of 2 suppliers')).not.toHaveLength(0);
});

it('shows Verify and Reject only on documents waiting for review, and no approval for an active supplier', async () => {
  setup();
  await userEvent.click((await screen.findAllByRole('button', { name: 'Manage Jinja Science Supplies' }))[0]);
  const popup = await screen.findByRole('dialog', { name: 'Jinja Science Supplies' });
  expect(await within(popup).findByText('Tax clearance certificate')).toBeVisible();
  expect(within(popup).getByText('1 of 4 verified')).toBeVisible();
  expect(within(popup).getByRole('button', { name: 'Verify Tax clearance certificate' })).toBeVisible();
  expect(within(popup).queryByRole('button', { name: 'Verify Business registration certificate' })).not.toBeInTheDocument();
  expect(within(popup).queryByRole('button', { name: /Approve supplier/ })).not.toBeInTheDocument();
});

it('approves a pending supplier through the confirmation dialog', async () => {
  setup();
  const approve = vi.spyOn(suppliersApi, 'approve').mockResolvedValue({ ...pending, status: 'ACTIVE' });
  await userEvent.click((await screen.findAllByRole('button', { name: 'Review Kampala Office Supplies Ltd' }))[0]);
  const popup = await screen.findByRole('dialog', { name: 'Kampala Office Supplies Ltd' });
  await userEvent.click(within(popup).getByRole('button', { name: /Approve supplier/ }));
  const confirm = screen.getByRole('alertdialog', { name: 'Approve Supplier' });
  expect(within(confirm).getByText('1 of 4 required documents verified')).toBeVisible();
  await userEvent.click(within(confirm).getByRole('button', { name: /Approve supplier/ }));
  await waitFor(() => expect(approve).toHaveBeenCalledWith(21));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
});

it('rejects a supplier in two steps with a reason of at least 10 characters', async () => {
  setup();
  const reject = vi.spyOn(suppliersApi, 'reject').mockResolvedValue({ ...pending, status: 'REJECTED' });
  await userEvent.click((await screen.findAllByRole('button', { name: 'Review Kampala Office Supplies Ltd' }))[0]);
  const popup = await screen.findByRole('dialog', { name: 'Kampala Office Supplies Ltd' });
  await userEvent.click(within(popup).getByRole('button', { name: /Reject supplier/ }));
  const step1 = screen.getByRole('alertdialog', { name: 'Reject Supplier' });
  const next = within(step1).getByRole('button', { name: 'Continue' });
  expect(next).toBeDisabled();
  await userEvent.type(within(step1).getByLabelText('Reason for rejecting'), 'Tax clearance expired.');
  await userEvent.click(next);
  const step2 = screen.getByRole('alertdialog', { name: 'Reject Kampala Office Supplies Ltd?' });
  expect(within(step2).getByText('Tax clearance expired.')).toBeVisible();
  expect(reject).not.toHaveBeenCalled();
  await userEvent.click(within(step2).getByRole('button', { name: /Reject supplier/ }));
  await waitFor(() => expect(reject).toHaveBeenCalledWith(21, 'Tax clearance expired.'));
});
