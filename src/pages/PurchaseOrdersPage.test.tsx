import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseOrdersPage } from './PurchaseOrdersPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { purchaseOrdersApi } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi } from '../api/procurement/evaluations.ts';
import { suppliersApi } from '../api/suppliers.ts';

describe('purchase order readiness', () => {
  it('lists a finalized award, excludes a closed unawarded request and loads the winning quote', async () => {
    const base = { status: 'APPROVED', request_type: 'goods', items: [], sourcing_status: 'CLOSED' };
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([
      { ...base, id: 1, title: 'Awarded goods', purchase_order_award: { solicitation_id: 7, winning_quote_id: 11 } },
      { ...base, id: 2, title: 'Unawarded goods', purchase_order_award: null },
    ] as RequisitionRecord[]);
    vi.spyOn(purchaseOrdersApi, 'list').mockResolvedValue([]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([]);
    const quotes = vi.spyOn(evaluationsApi, 'listQuotes').mockResolvedValue([
      { id: 11, supplier_name: 'Winning supplier', status: 'AWARDED', amount: '100', currency: 'UGX', response: '', submitted_at: '' },
    ]);
    render(<PurchaseOrdersPage navigate={vi.fn()} createMode />);
    fireEvent.click(await screen.findByRole('button', { name: /Awarded goods/ }));
    expect(screen.queryByText('Unawarded goods')).not.toBeInTheDocument();
    await waitFor(() => expect(quotes).toHaveBeenCalledWith(7));
  });
});
