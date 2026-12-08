import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { financeInvoicesApi, type FinanceInvoice } from '../../api/finance/invoices.ts';
import { requisitionContractsApi, type RequisitionContractRecord } from '../../api/procurement/requisitionContracts.ts';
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

it('records a service invoice against an approved service contract', async () => {
  const list = vi.spyOn(financeInvoicesApi, 'list').mockResolvedValue([]);
  const documents = vi.spyOn(financeInvoicesApi, 'documents').mockResolvedValue([]);
  const record = vi.spyOn(financeInvoicesApi, 'record').mockResolvedValue({ ...invoice, purchase_order: null, po_number: null, contract: 2 });
  const contracts = vi.spyOn(requisitionContractsApi, 'list').mockResolvedValue([
    { id: 2, reference: 'CT-2026-00002', supplier_name: 'Kampala Facility Works', value: '1900000.00', kind: 'SERVICES', status: 'APPROVED', requisition: 7 },
    { id: 3, reference: 'CT-2026-00003', supplier_name: 'Draft Ltd', value: '10.00', kind: 'SERVICES', status: 'DRAFT', requisition: 8 },
  ] as RequisitionContractRecord[]);
  try {
    render(<InvoiceVerificationWorkspace />);
    await userEvent.click(await screen.findByRole('button', { name: 'Record invoice' }));
    const dialog = screen.getByRole('dialog', { name: 'Record invoice' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Service contract' }));
    const select = await within(dialog).findByRole('combobox', { name: 'Service contract' });
    await waitFor(() => expect(select).toBeEnabled());
    expect(within(select).queryByRole('option', { name: /CT-2026-00003/ })).not.toBeInTheDocument();
    await userEvent.selectOptions(select, '2');
    await userEvent.type(within(dialog).getByLabelText('Supplier invoice number'), 'INV-77');
    await userEvent.type(within(dialog).getByLabelText('Amount (UGX)'), '1900000');
    await userEvent.upload(within(dialog).getByLabelText('Invoice document'), new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' }));
    // jsdom flags an uploaded file input as missing and leaves the file out of FormData(form),
    // so submit the form directly and carry the file over the way a browser does.
    const RealFormData = FormData;
    vi.stubGlobal('FormData', class extends RealFormData {
      constructor(form?: HTMLFormElement) {
        super(form);
        const input = form?.querySelector<HTMLInputElement>('input[type=file]');
        if (input?.files?.[0]) this.set(input.name, input.files[0]);
      }
    });
    fireEvent.submit(dialog.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(record).toHaveBeenCalled());
    const body = record.mock.calls[0][0];
    expect(body.get('contract')).toBe('2');
    expect(body.get('purchase_order')).toBeNull();
  } finally {
    list.mockRestore();
    documents.mockRestore();
    record.mockRestore();
    contracts.mockRestore();
    vi.unstubAllGlobals();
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
