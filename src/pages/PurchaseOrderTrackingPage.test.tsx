import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PurchaseOrderRecord } from '../api/procurement/purchaseOrders.ts';
import { PurchaseOrderTrackingPage } from './PurchaseOrderTrackingPage.tsx';
import { orderStage } from '../lib/procurement/purchaseOrderStage.ts';

const purchaseOrdersApi = vi.hoisted(() => ({ list: vi.fn(), dispatch: vi.fn(), deliveryUpdates: vi.fn() }));
vi.mock('../api/procurement/purchaseOrders.ts', () => ({ purchaseOrdersApi }));

const base: PurchaseOrderRecord = {
  id: 1, reference: 'PO-0001', status: 'DISPATCHED', requisition: 42, supplier: 3, supplier_name: 'ChemLab Uganda',
  supplier_email: 'orders@chemlab.ug', requisition_title: 'Lab reagents', department_name: 'Clinical', lines: [], total: '9800000.00',
  currency: 'UGX', delivery_address: 'Main store', expected_delivery_date: '2026-12-01', terms: 'Net 30', generated_at: '2026-11-14T08:00:00Z',
  delivery_status: 'SENT', delivery_attempts: 1, last_error: '', dispatched_at: '2026-11-14T09:00:00Z', dispatched_by: 1,
  latest_delivery_update: { status: 'DELAYED', expected_date: '2026-12-05', actual_date: null, note: '' },
};
const failed: PurchaseOrderRecord = {
  ...base, id: 2, reference: 'PO-0002', supplier_name: 'Medline Supplies', supplier_email: 'sales@medline.ug', status: 'GENERATED',
  delivery_status: 'FAILED', dispatched_at: null, last_error: 'Mail server rejected the message.', latest_delivery_update: null, generated_at: '2026-11-15T08:00:00Z',
};

describe('PurchaseOrderTrackingPage', () => {
  beforeEach(() => {
    purchaseOrdersApi.list.mockReset().mockResolvedValue([base, failed]);
    purchaseOrdersApi.dispatch.mockReset();
    purchaseOrdersApi.deliveryUpdates.mockReset().mockResolvedValue([
      { id: 9, status: 'DELAYED', expected_date: '2026-12-05', actual_date: null, carrier_or_reference: 'DHL 123', delay_reason: 'Customs hold', note: '', created_at: '2026-11-20T10:00:00Z' },
    ]);
  });

  it('groups orders by where they stand', () => {
    expect(orderStage(base)).toBe('Delayed');
    expect(orderStage(failed)).toBe('Send failed');
    expect(orderStage({ ...base, status: 'RECEIVED' })).toBe('Receiving');
    expect(orderStage({ ...base, status: 'DISPUTED' })).toBe('Disputed');
  });

  it('shows real orders and the supplier delivery updates of the selected order', async () => {
    render(<PurchaseOrderTrackingPage navigate={vi.fn()} />);
    expect(await screen.findByText('PO-0001')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /Delayed/ }));
    expect(screen.queryByText('PO-0002')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Track PO-0001' }));
    expect(purchaseOrdersApi.deliveryUpdates).toHaveBeenCalledWith(1, expect.anything());
    expect(await screen.findByText('Delay: Customs hold')).toBeInTheDocument();
    expect(screen.getByText('Carrier / reference: DHL 123')).toBeInTheDocument();
  });

  it('retries sending an order that failed to reach the supplier', async () => {
    purchaseOrdersApi.dispatch.mockResolvedValue({ ...failed, delivery_status: 'SENT', status: 'DISPATCHED', dispatched_at: '2026-11-21T10:00:00Z' });
    render(<PurchaseOrderTrackingPage navigate={vi.fn()} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Track PO-0002' }));
    const details = screen.getByRole('complementary', { name: 'Order tracking details' });
    expect(within(details).getByText(/Mail server rejected the message/)).toBeInTheDocument();
    await userEvent.click(within(details).getByRole('button', { name: 'Retry sending' }));
    expect(purchaseOrdersApi.dispatch).toHaveBeenCalledWith(2);
    expect(await screen.findByText('PO-0002 was sent to Medline Supplies.')).toBeInTheDocument();
  });
});
