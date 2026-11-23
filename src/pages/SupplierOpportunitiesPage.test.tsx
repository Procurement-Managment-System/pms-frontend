import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { supplierPortalApi, type SupplierProfile, type SupplierRFQ } from '../api/supplierPortal.ts';
import { SupplierOpportunitiesPage } from './SupplierOpportunitiesPage.tsx';

const rfq: SupplierRFQ = {
  invitation_id: 41, reference: 'RFQ-41', title: 'Classroom desks', kind: 'RFQ',
  closing_at: '2099-01-01T10:00:00Z', effective_status: 'PUBLISHED', quote_status: null,
  items: [{ name: 'Desk', quantity: 2, unit: 'each' }], lots: [], attachments: [],
};

it('retries only unsaved attachments after the quotation is recorded', async () => {
  vi.spyOn(supplierPortalApi, 'profile').mockResolvedValue({ status: 'ACTIVE' } as SupplierProfile);
  vi.spyOn(supplierPortalApi, 'rfqs').mockResolvedValue([rfq]);
  vi.spyOn(supplierPortalApi, 'rfq').mockResolvedValue(rfq);
  const submit = vi.spyOn(supplierPortalApi, 'submitQuote').mockResolvedValue({ status: 'SUBMITTED' });
  const upload = vi.spyOn(supplierPortalApi, 'uploadQuoteAttachment')
    .mockResolvedValueOnce({ id: 1 }).mockRejectedValueOnce(new Error('Network unavailable.')).mockResolvedValueOnce({ id: 2 });
  render(<SupplierOpportunitiesPage navigate={vi.fn()} />);

  const title = await screen.findByText('Classroom desks');
  const card = title.closest('article');
  expect(card).not.toBeNull();
  fireEvent.click(within(card!).getByRole('button', { name: /view/i }));
  fireEvent.click(await screen.findByRole('button', { name: 'Submit Quotation' }));
  fireEvent.change(screen.getByLabelText('Response / offer details'), { target: { value: 'Delivery included.' } });
  fireEvent.change(screen.getByLabelText('Unit price for Desk'), { target: { value: '120.50' } });
  fireEvent.click(screen.getByLabelText(/I confirm/));
  const first = new File(['PDF'], 'first.pdf', { type: 'application/pdf' });
  const second = new File(['PDF'], 'second.pdf', { type: 'application/pdf' });
  fireEvent.change(screen.getByLabelText(/attach quotation documents/i), { target: { files: [first, second] } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit quotation' }));

  const retry = await screen.findByRole('button', { name: 'Try the attachment again' });
  expect(screen.getByRole('status')).toHaveTextContent('Quotation saved. Could not attach second.pdf.');
  fireEvent.click(retry);
  expect(await screen.findByText('Quotation and supporting documents submitted.')).toBeVisible();
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith(41, expect.objectContaining({ amount: '241.00' }));
  expect(upload.mock.calls).toEqual([[41, first], [41, second], [41, second]]);
});

it('explains that a pending account must be active before it can see requests', async () => {
  vi.restoreAllMocks();
  vi.spyOn(supplierPortalApi, 'profile').mockResolvedValue({ status: 'PENDING' } as SupplierProfile);
  const rfqs = vi.spyOn(supplierPortalApi, 'rfqs').mockResolvedValue([rfq]);
  const navigate = vi.fn();
  render(<SupplierOpportunitiesPage navigate={navigate} />);

  expect(await screen.findByText(/your account must be active/i)).toBeVisible();
  expect(rfqs).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Edit company profile' }));
  expect(navigate).toHaveBeenCalledWith('Company Profile');
});
