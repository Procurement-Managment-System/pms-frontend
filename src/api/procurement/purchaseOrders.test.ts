import { beforeEach, describe, expect, it, vi } from 'vitest';
import { download, request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { purchaseOrdersApi } from './purchaseOrders.ts';

vi.mock('../client.ts', () => ({ download: vi.fn(), request: vi.fn() }));
vi.mock('../../hooks/useApiCollection.ts', () => ({ listRecords: vi.fn() }));

describe('purchase order frontend API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists saved purchase orders through the existing collection endpoint', async () => {
    vi.mocked(listRecords).mockResolvedValue([]);
    await purchaseOrdersApi.list();
    expect(listRecords).toHaveBeenCalledWith('/api/purchase-orders/', undefined);
  });

  it('generates a PO through the existing requisition action with commercial details', async () => {
    vi.mocked(request).mockResolvedValue({ id: 7 });
    const payload = {
      supplier: 14,
      quote: 9,
      line_prices: [{ requisition_item: 2, unit_price: '12500.00' }],
      delivery_address: 'GreenHill Main Campus Store',
      expected_delivery_date: '2026-12-10',
      terms: 'Net 30 days',
    };

    await purchaseOrdersApi.generate(42, payload);

    expect(request).toHaveBeenCalledWith('/api/requisitions/42/purchase-order/generate/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  });

  it('dispatches a saved PO through the existing dispatch action', async () => {
    vi.mocked(request).mockResolvedValue({ id: 7, delivery_status: 'SENT' });
    await purchaseOrdersApi.dispatch(7, [3, 4]);
    expect(request).toHaveBeenCalledWith('/api/purchase-orders/7/dispatch/', { method: 'POST', body: JSON.stringify({ recipients: [3, 4] }) });
  });

  it('downloads the editable purchase-order template as an XLSX file', async () => {
    const order = { id: 7, reference: 'PO-000007' } as Parameters<typeof purchaseOrdersApi.downloadTemplate>[0];
    await purchaseOrdersApi.downloadTemplate(order);
    expect(download).toHaveBeenCalledWith('/api/purchase-orders/7/template/', 'PO-000007.xlsx');
  });
});
