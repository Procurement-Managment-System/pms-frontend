import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { financeInvoicesApi, type PaymentReadiness } from '../../api/finance/invoices.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import { PaymentReadinessLookup } from './PaymentReadinessLookup.tsx';

it('lets the person pick an order by number, supplier or request instead of typing its ID', async () => {
  vi.spyOn(purchaseOrdersApi, 'list').mockResolvedValue([
    { id: 1, reference: 'PO-000001', supplier_name: 'Eric Electronics', requisition_title: 'Chalk (Academic)', total: '25000.00', receiving_status: 'RECEIVED' },
  ] as PurchaseOrderRecord[]);
  const readiness = vi.spyOn(financeInvoicesApi, 'readiness').mockResolvedValue({
    ordered_total: '25000.00', received_value: '25000.00', invoiced_total_recorded: '0.00', invoiced_total_verified: '0.00',
    paid_total: '0.00', remaining_payable: '0.00', valuation_warnings: [], invoices: [],
  } as unknown as PaymentReadiness);
  const onLookup = vi.fn();
  render(<PaymentReadinessLookup onLookup={onLookup} />);
  const picker = await screen.findByRole('combobox', { name: /Purchase order/ });
  await screen.findByRole('option', { name: 'PO-000001 · Eric Electronics · Chalk (Academic) · UGX 25,000 · received', hidden: true });
  fireEvent.change(picker, { target: { value: '1' } });
  await waitFor(() => expect(onLookup).toHaveBeenLastCalledWith('1'));
  expect(readiness).toHaveBeenCalledWith('1');
  expect(await screen.findByText('No invoices recorded for this order.')).toBeVisible();
});
