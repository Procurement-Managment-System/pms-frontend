import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  storesReceivingApi,
  type GoodsReceipt,
  type IntakeOrder,
} from '../api/stores/receiving.ts';
import { storesReportingApi } from '../api/stores/reporting.ts';
import { storesStockApi, type StockItem } from '../api/stores/stock.ts';
import { StoreManagerDashboard } from './StoreManagerDashboard.tsx';

const order: IntakeOrder = {
  id: 42,
  number: 'PO-1042',
  supplier_name: 'OfficePro Supplies',
  department: 'Administration',
  status: 'PARTIALLY_RECEIVED',
  expected_delivery_date: '2026-11-26',
  outstanding_qty: 12,
};

const receipt: GoodsReceipt = {
  id: 87,
  number: 'GRN-0087',
  purchase_order: order.id,
  purchase_order_number: order.number,
  supplier_name: order.supplier_name,
  status: 'DRAFT',
  received_at: '2026-11-23T09:15:00+03:00',
  delivery_type: 'PARTIAL',
  notes: '',
  lines: [],
};

const stock: StockItem[] = [
  {
    id: 1,
    item_name: 'A4 paper',
    unit: 'Reams',
    quantity_on_hand: 4,
    average_unit_cost: '15000',
    reorder_level: 10,
  },
  {
    id: 2,
    item_name: 'Blue pens',
    unit: 'Boxes',
    quantity_on_hand: 24,
    average_unit_cost: '8000',
    reorder_level: 5,
  },
];

afterEach(() => vi.restoreAllMocks());

describe('Store Manager overview', () => {
  it('shows live stores data and keeps actions connected to existing pages', async () => {
    vi.spyOn(storesReceivingApi, 'orders').mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [order],
    });
    vi.spyOn(storesReceivingApi, 'receipts').mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [receipt],
    });
    vi.spyOn(storesStockApi, 'items').mockImplementation(async (_query, low) =>
      low ? [stock[0]] : stock,
    );
    vi.spyOn(storesReportingApi, 'sageCount').mockResolvedValue({
      count: 2,
      next: null,
      previous: null,
      results: [],
    });
    const navigate = vi.fn();
    const user = userEvent.setup();

    render(<StoreManagerDashboard navigate={navigate} />);

    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening)/ })).toBeInTheDocument();
    expect(await screen.findByText('PO-1042')).toBeInTheDocument();
    expect(screen.getByText('Delivery status')).toBeInTheDocument();
    expect(screen.getByText('Inventory health')).toBeInTheDocument();
    expect(screen.getByText('Pending Sage syncs')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /review 1 low-stock item/i }));
    expect(navigate).toHaveBeenCalledWith('Inventory & Stock');
  });
});
