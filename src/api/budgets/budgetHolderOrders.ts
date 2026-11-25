import { request } from '../client.ts';

/** `PurchaseOrder.ReceivingStatus` on the backend. */
export type ReceivingStatus = 'NOT_RECEIVED' | 'PARTIALLY_RECEIVED' | 'RECEIVED';

/** One row of `GET /api/budget-holder/purchase-orders/`: a dispatched order in the holder's line scope. */
export interface BudgetHolderOrder {
  id: number;
  requisition: number;
  reference: string;
  title: string;
  supplier_name: string;
  total: string;
  currency: string;
  status: string;
  receiving_status: ReceivingStatus;
  expected_delivery_date: string | null;
}

/** A purchase order line as saved when the order was raised (`requisitions/orders.py`). */
export interface BudgetHolderOrderLine {
  name?: string;
  details?: string;
  quantity?: string | number;
  unit?: string;
  unit_price?: string | number;
  total?: string | number;
}

export interface BudgetHolderOrderDetail extends BudgetHolderOrder {
  lines: BudgetHolderOrderLine[];
  delivery_address: string;
  terms: string;
  dispatched_at: string;
}

export interface BudgetHolderOrderFilters {
  page: number;
  search: string;
  receivingStatus: ReceivingStatus | '';
}

export const BUDGET_HOLDER_ORDER_PAGE_SIZE = 20;

/** Read-only, server-scoped purchase orders for the signed-in Budget Holder. */
export const budgetHolderOrdersApi = {
  list({ page, search, receivingStatus }: BudgetHolderOrderFilters, signal?: AbortSignal) {
    const query = new URLSearchParams({ page: String(page), page_size: String(BUDGET_HOLDER_ORDER_PAGE_SIZE) });
    if (search.trim()) query.set('q', search.trim());
    if (receivingStatus) query.set('receiving_status', receivingStatus);
    return request<{ count: number; results: BudgetHolderOrder[] }>(
      `/api/budget-holder/purchase-orders/?${query.toString()}`, { signal },
    );
  },
  get(id: number, signal?: AbortSignal) {
    return request<BudgetHolderOrderDetail>(`/api/budget-holder/purchase-orders/${id}/`, { signal });
  },
};
