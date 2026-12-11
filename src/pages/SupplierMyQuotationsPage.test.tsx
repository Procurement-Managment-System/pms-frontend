import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { supplierPortalApi } from '../api/supplierPortal.ts';
import { SupplierMyQuotationsPage } from './SupplierMyQuotationsPage.tsx';

vi.mock('../api/supplierPortal.ts', () => ({
  supplierPortalApi: { quotations: vi.fn(), quotation: vi.fn() },
}));

const quotation = {
  id: 1, reference: 'QUO-123', solicitation_title: 'School supplies',
  solicitation_reference: 'RFQ-000042', solicitation_closing_at: '2026-12-20T15:00:00Z',
  solicitation_opening_at: null, solicitation_effective_status: 'PUBLISHED', solicitation_responses_open: false,
  submitted_at: '2026-11-20', amount: '1200', status: 'SUBMITTED',
  original_amount: null, original_lines: null, status_history: [], valid_until: null,
  delivery_days: null, delivery_date: null, delivery_terms: '', payment_terms: '',
  notes: '', lines: [], attachments: [], negotiations: [],
} as Awaited<ReturnType<typeof supplierPortalApi.quotations>>[number];

it('displays quotations after the initial request completes', async () => {
  vi.mocked(supplierPortalApi.quotations).mockResolvedValueOnce([quotation]);
  render(<SupplierMyQuotationsPage />);
  expect(await screen.findByText('QUO-123')).toBeInTheDocument();
  expect(screen.getByText('School supplies')).toBeInTheDocument();
  expect(screen.getByText('RFQ-000042')).toBeInTheDocument();
  expect(screen.getByText('20 Dec 2026')).toBeInTheDocument();
});

it('reloads and shows persisted negotiation history when a supplier reopens a quotation', async () => {
  const history = [{
    id: 7, actor: 'PROCUREMENT' as const, action: 'OFFER' as const, amount: '1100.00',
    lines: null, message: 'Please review this negotiated price.', actor_name: 'Procurement Officer',
    created_at: '2026-12-10T09:00:00Z',
  }];
  vi.mocked(supplierPortalApi.quotations).mockResolvedValueOnce([quotation]);
  vi.mocked(supplierPortalApi.quotation).mockResolvedValue({ ...quotation, negotiations: history });
  render(<SupplierMyQuotationsPage />);

  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'View' }));
  let dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('tab', { name: 'Negotiation' }));
  expect(await within(dialog).findByText('Please review this negotiated price.')).toBeInTheDocument();

  await user.click(within(dialog).getByRole('button', { name: 'Close quotation details' }));
  await user.click(screen.getByRole('button', { name: 'View' }));
  dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('tab', { name: 'Negotiation' }));
  expect(await within(dialog).findByText('Please review this negotiated price.')).toBeInTheDocument();
  expect(supplierPortalApi.quotation).toHaveBeenCalledTimes(2);
});

it('opens the submitted offer and removes the redundant button on that tab', async () => {
  vi.mocked(supplierPortalApi.quotations).mockResolvedValueOnce([quotation]);
  vi.mocked(supplierPortalApi.quotation).mockResolvedValueOnce(quotation);
  render(<SupplierMyQuotationsPage />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'View' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'View submitted offer' }));
  expect(within(dialog).getByRole('heading', { name: 'Submitted offer' })).toBeInTheDocument();
  expect(within(dialog).queryByRole('button', { name: 'View submitted offer' })).not.toBeInTheDocument();
});
