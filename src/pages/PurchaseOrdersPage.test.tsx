import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseOrdersPage } from './PurchaseOrdersPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { purchaseOrdersApi } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi } from '../api/procurement/evaluations.ts';
import { suppliersApi } from '../api/suppliers.ts';

describe('purchase order readiness', () => {
  it('lists a finalized award, excludes a closed unawarded request and loads the winning quote', async () => {
    const base = { status: 'APPROVED', request_type: 'goods', items: [{ id: 19, quantity: 2, item_name: 'Chair', estimated_unit_cost: '60.00' }], sourcing_status: 'CLOSED' };
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([
      { ...base, id: 1, title: 'Awarded goods', purchase_order_award: { solicitation_id: 7, winning_quote_id: 11, supplier_id: 4, supplier_name: 'Current supplier name', line_prices: { 19: '50.00' } } },
      { ...base, id: 2, title: 'Unawarded goods', purchase_order_award: null },
    ] as RequisitionRecord[]);
    vi.spyOn(purchaseOrdersApi, 'list').mockResolvedValue([]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([
      { id: 4, name: 'Current supplier name', email: 'supplier@example.test', status: 'ACTIVE' },
    ]);
    const quotes = vi.spyOn(evaluationsApi, 'listQuotes').mockResolvedValue([
      { id: 11, supplier_name: 'Winning supplier', status: 'AWARDED', amount: '100', currency: 'UGX', response: '', submitted_at: '', delivery_date: '2027-02-01', payment_terms: 'Net 30', delivery_terms: 'Deliver to Stores' },
    ]);
    render(<PurchaseOrdersPage navigate={vi.fn()} createMode />);
    fireEvent.click(await screen.findByRole('button', { name: /Awarded goods/ }));
    expect(screen.queryByText('Unawarded goods')).not.toBeInTheDocument();
    await waitFor(() => expect(quotes).toHaveBeenCalledWith(7, expect.any(AbortSignal)));
    expect(await screen.findByDisplayValue('Net 30')).toBeVisible();
    expect(screen.getByLabelText('Supplier')).toHaveValue('4');
    expect(screen.getByLabelText('Expected delivery date')).toHaveValue('2027-02-01');
    expect(screen.getByLabelText('Delivery terms')).toHaveValue('Deliver to Stores');
    expect(screen.getByRole('spinbutton', { name: 'Unit price for Chair' })).toHaveValue(50);
    expect(screen.getByRole('spinbutton', { name: 'Unit price for Chair' })).toHaveAttribute('readonly');
  });
});
