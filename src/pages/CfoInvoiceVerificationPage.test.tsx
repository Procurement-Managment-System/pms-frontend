import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { financeInvoicesApi, type FinanceInvoice } from '../api/finance/invoices.ts';
import { purchaseOrdersApi } from '../api/procurement/purchaseOrders.ts';
import { CfoInvoiceVerificationPage } from './CfoInvoiceVerificationPage.tsx';

const invoice = {
  id: 7, number: 'INV-0007', invoice_number: '1', purchase_order: 1, po_number: 'PO-000001', contract: null,
  invoice_date: '2026-12-31', due_date: '2026-12-31', amount: '25000.00', tax_amount: '0.00', status: 'RECORDED',
  match_status: 'MATCHED', match_details: {}, recorded_by: 5, decision_reason: '',
} as FinanceInvoice;

afterEach(() => window.history.replaceState(null, '', '/supplier-invoices'));

it('opens an invoice on its own screen and goes back to the list', async () => {
  vi.spyOn(financeInvoicesApi, 'list').mockResolvedValue([invoice]);
  vi.spyOn(financeInvoicesApi, 'detail').mockResolvedValue(invoice);
  vi.spyOn(purchaseOrdersApi, 'list').mockResolvedValue([]);
  render(<CfoInvoiceVerificationPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View invoice' }));
  expect(await screen.findByRole('heading', { name: 'Invoice 1' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Record invoice' })).toBeNull();
  expect(screen.getByText('The invoice matches the order and receipts.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Verify invoice' })).toBeVisible();
  expect(new URL(window.location.href).searchParams.get('invoice')).toBe('7');
  fireEvent.click(screen.getByRole('button', { name: 'Back to supplier invoices' }));
  expect(await screen.findByRole('button', { name: 'Record invoice' })).toBeVisible();
  expect(new URL(window.location.href).searchParams.get('invoice')).toBeNull();
});

it('reopens the invoice in the address bar after a refresh', async () => {
  window.history.replaceState(null, '', '/supplier-invoices?invoice=7');
  vi.spyOn(financeInvoicesApi, 'detail').mockResolvedValue(invoice);
  render(<CfoInvoiceVerificationPage />);
  expect(await screen.findByRole('heading', { name: 'Invoice 1' })).toBeVisible();
});
