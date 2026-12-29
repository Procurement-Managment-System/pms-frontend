import { ToastViewport } from '../components/layout/ToastViewport.tsx';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseOrdersPage } from './PurchaseOrdersPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi } from '../api/procurement/evaluations.ts';
import { suppliersApi } from '../api/suppliers.ts';

describe('purchase order readiness', () => {
  it('saves only the selected manual prices without a solicitation', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([{
      id: 5, title: 'Office goods', status: 'APPROVED', request_type: 'goods',
      items: [{ id: 21, quantity: 2, item_name: 'Chair' }, { id: 22, quantity: 1, item_name: 'Desk' }],
    }] as RequisitionRecord[]);
    vi.spyOn(purchaseOrdersApi, 'list').mockResolvedValue([]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([
      { id: 4, name: 'Office supplier', email: 'supplier@example.test', status: 'ACTIVE' },
    ]);
    const saved = {
      id: 7, reference: 'PO-7', requisition: 5, currency: 'UGX', receiving_status: 'NOT_RECEIVED',
      status: 'GENERATED', delivery_status: 'PENDING', lines: [], total: '30.00', supplier_name: 'Office supplier',
    } as unknown as PurchaseOrderRecord;
    const generate = vi.spyOn(purchaseOrdersApi, 'generate').mockResolvedValue(saved);
    const navigate = vi.fn();
    render(<><ToastViewport /><PurchaseOrdersPage navigate={navigate} createMode /></>);
    fireEvent.click(await screen.findByRole('tab', { name: /Approved requisitions/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Enter prices for Office goods/ }));
    fireEvent.change(screen.getByLabelText('Supplier'), { target: { value: '4' } });
    fireEvent.click(screen.getByLabelText('Include Desk'));
    expect(screen.getByLabelText('Unit price for Desk')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Unit price for Chair'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save purchase order' }));
    await waitFor(() => expect(generate).toHaveBeenCalledWith(5, {
      supplier: 4, priced_items_only: true, line_prices: [{ requisition_item: 21, unit_price: '15.00' }],
    }));
    const dispatch = vi.spyOn(purchaseOrdersApi, 'dispatch')
      .mockResolvedValueOnce(saved)
      .mockResolvedValueOnce({ ...saved, delivery_status: 'FAILED', last_error: 'Try again' })
      .mockResolvedValueOnce({ ...saved, delivery_status: 'SENT' });
    fireEvent.click(await screen.findByRole('button', { name: 'Send purchase order' }));
    expect(await screen.findByText(/queued for delivery/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Send purchase order' }));
    const retry = await screen.findByRole('button', { name: 'Retry sending to supplier' });
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.queryByText(/sent successfully/)).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByText('PO-7 sent successfully to Office supplier.')).toHaveClass('toast-success');
    expect(navigate).toHaveBeenCalledWith('Sourcing & RFQs');
    expect(dispatch).toHaveBeenCalledTimes(3);
  });

  it('loads a completed quotation and creates its PO with quote details hidden from preparation', async () => {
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
    const savedOrder = {
      id: 50, reference: 'PO-000050', status: 'GENERATED', receiving_status: 'NOT_RECEIVED', requisition: 1, supplier: 4, quote: 11,
      supplier_name: 'Winning supplier', supplier_email: 'supplier@example.test', requisition_title: 'Awarded goods', department_name: 'Stores',
      lines: [{ requisition_item: 19, name: 'Chair', details: '', quantity: 2, unit: '', unit_price: '50.00', total: '100.00' }],
      total: '100.00', currency: 'UGX', delivery_address: 'Greenhill campus', expected_delivery_date: '2027-02-01', terms: 'Net 30\n\nDeliver to Stores',
      generated_at: '2026-12-11T08:00:00Z', delivery_status: 'PENDING', delivery_attempts: 0, signing_state: 'UNSIGNED', signed_by: null,
      signed_at: null, distribution_recipient_ids: [], last_error: '', dispatched_at: null, dispatched_by: null, latest_delivery_update: null,
    } as PurchaseOrderRecord;
    const generate = vi.spyOn(purchaseOrdersApi, 'generate').mockResolvedValue(savedOrder);
    render(<PurchaseOrdersPage navigate={vi.fn()} createMode />);
    fireEvent.click(await screen.findByRole('button', { name: /Create PO from quotation for Awarded goods/ }));
    expect(screen.queryByText('Unawarded goods')).not.toBeInTheDocument();
    await waitFor(() => expect(quotes).toHaveBeenCalledWith(7, expect.any(AbortSignal)));
    expect(await screen.findByText(/Winning supplier/)).toBeVisible();
    expect(screen.queryByLabelText('Supplier')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Expected delivery date')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Purchase and delivery terms')).not.toBeInTheDocument();
    expect(screen.queryByText('Net 30')).not.toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Unit price for Chair' })).toHaveValue(50);
    expect(screen.getByRole('spinbutton', { name: 'Unit price for Chair' })).toHaveAttribute('readonly');
    fireEvent.click(screen.getByRole('button', { name: 'Create purchase order PDF' }));
    await waitFor(() => expect(generate).toHaveBeenCalledWith(1, {
      supplier: 4, quote: 11, line_prices: [{ requisition_item: 19, unit_price: '50.00' }],
    }));
  });
});
