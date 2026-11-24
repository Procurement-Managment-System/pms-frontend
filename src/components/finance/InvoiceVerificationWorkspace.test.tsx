import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { financeInvoicesApi, type FinanceInvoice } from '../../api/finance/invoices.ts';
import { InvoiceVerificationWorkspace } from './InvoiceVerificationWorkspace.tsx';

const invoice: FinanceInvoice = {
  id: 8, number: 'INV-0008', invoice_number: 'IN-24', purchase_order: 4, po_number: 'PO-0004',
  invoice_date: '2026-11-22', due_date: null, amount: '200.00', tax_amount: '0.00',
  status: 'RECORDED', match_status: 'MISMATCH', match_details: {}, recorded_by: 5, decision_reason: '',
};

it('requires a purchase order lookup before recording an invoice', async () => {
  const list = vi.spyOn(financeInvoicesApi, 'list').mockResolvedValue([]);
  const documents = vi.spyOn(financeInvoicesApi, 'documents').mockResolvedValue([]);
  try {
    render(<InvoiceVerificationWorkspace />);
    await userEvent.click(await screen.findByRole('button', { name: 'Record invoice' }));
    const dialog = screen.getByRole('dialog', { name: 'Record invoice' });
    expect(within(dialog).getByRole('button', { name: 'Record invoice' })).toBeDisabled();
  } finally {
    list.mockRestore();
    documents.mockRestore();
  }
});

it('requires an explanation before overriding an invoice mismatch', async () => {
  const list = vi.spyOn(financeInvoicesApi, 'list').mockResolvedValue([invoice]);
  const detail = vi.spyOn(financeInvoicesApi, 'detail').mockResolvedValue(invoice);
  const documents = vi.spyOn(financeInvoicesApi, 'documents').mockResolvedValue([]);
  try {
    render(<InvoiceVerificationWorkspace />);
    await userEvent.click(await screen.findByRole('button', { name: 'View invoice' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Verify invoice' }));
    const submit = screen.getByRole('button', { name: 'Confirm decision' });
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: /overriding the mismatch/i }), 'Reviewed receipt');
    expect(submit).toBeEnabled();
  } finally {
    list.mockRestore();
    detail.mockRestore();
    documents.mockRestore();
  }
});
