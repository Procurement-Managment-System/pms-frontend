import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { storesReceivingApi, type GoodsReceipt, type IntakeOrder, type IntakeOrderDetail } from '../../api/stores/receiving.ts';
import { StoreReceivingWorkspace } from './StoreReceivingWorkspace.tsx';

const order: IntakeOrder = {
  id: 24,
  number: 'PO-2026-0241',
  supplier_name: 'OfficePro Supplies',
  department: 'Administration',
  status: 'PARTIALLY_RECEIVED',
  expected_delivery_date: '2026-11-24',
  outstanding_qty: 60,
};

const detail: IntakeOrderDetail = {
  ...order,
  receivable: true,
  lines: [{
    po_line_key: { requisition_item: 101 },
    item_name: 'A4 printer paper',
    unit: 'Reams',
    ordered_qty: 100,
    received_qty: 40,
    outstanding_qty: 60,
  }],
};

const receipt: GoodsReceipt = {
  id: 81,
  number: 'GRN-2026-0181',
  purchase_order: order.id,
  purchase_order_number: order.number,
  supplier_name: order.supplier_name,
  status: 'VERIFIED',
  received_at: '2026-11-23T09:15:00+03:00',
  delivery_type: 'PARTIAL',
  notes: '',
  lines: [{
    id: 1,
    po_line_key: { requisition_item: 101 },
    item_name: 'A4 printer paper',
    unit: 'Reams',
    received_qty: 40,
    accepted_qty: 40,
    rejected_qty: 0,
    outstanding_qty: 60,
  }],
};

afterEach(() => vi.restoreAllMocks());

describe('Store purchase orders', () => {
  it('opens delivery progress and receiving from the consolidated purchase-order list', async () => {
    vi.spyOn(storesReceivingApi, 'orders').mockResolvedValue({ count: 1, next: null, previous: null, results: [order] });
    vi.spyOn(storesReceivingApi, 'order').mockResolvedValue(detail);
    vi.spyOn(storesReceivingApi, 'receipts').mockResolvedValue({ count: 1, next: null, previous: null, results: [receipt] });
    const user = userEvent.setup();

    render(<StoreReceivingWorkspace />);

    expect(await screen.findByText(order.number)).toBeInTheDocument();
    expect(screen.getAllByText('Partially received')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: /view order/i }));

    expect(await screen.findByRole('heading', { name: order.number })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Delivery progress' })).toBeInTheDocument();
    expect(screen.getByText('A4 printer paper')).toBeInTheDocument();
    expect(screen.getByText(receipt.number)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /printer paper delivery progress/i })).toHaveAttribute('value', '40');

    await user.click(screen.getByRole('button', { name: 'Receive goods' }));
    expect(await screen.findByRole('dialog', { name: 'Record goods received' })).toBeInTheDocument();
    expect(screen.getByLabelText('Delivery type')).toHaveValue('PARTIAL');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Delivery progress' })).toBeInTheDocument();
  });
});
