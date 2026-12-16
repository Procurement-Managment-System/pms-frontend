import { request } from '../client.ts';

export interface StoresPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface OrderLineKey { requisition_item: number }

export interface IntakeOrder {
  id: number;
  number: string;
  supplier_name: string;
  department: string;
  status: string;
  expected_delivery_date: string | null;
  outstanding_qty: number;
}

export interface IntakeOrderDetail extends IntakeOrder {
  receivable: boolean;
  lines: {
    po_line_key: OrderLineKey;
    item_name: string;
    unit: string;
    ordered_qty: number;
    received_qty: number;
    outstanding_qty: number;
  }[];
}

export interface ReceiptLineInput {
  po_line_key: OrderLineKey;
  received_qty: number;
  accepted_qty: number;
  rejected_qty: number;
  notes?: string;
}

export interface ReceiptInput {
  purchase_order: number;
  delivery_type: 'FULL' | 'PARTIAL';
  notes?: string;
  lines: ReceiptLineInput[];
}

import type { WorkActivityEvent } from '../requisitions/requisitions.ts';

export interface GoodsReceipt extends ReceiptInput {
  work_activity?: WorkActivityEvent[];
  id: number;
  number: string;
  purchase_order_number: string;
  supplier_name: string;
  status: 'DRAFT' | 'VERIFIED';
  received_at: string;
  lines: (ReceiptLineInput & { id: number; item_name: string; unit: string; outstanding_qty: number })[];
}

export interface VerifiedReceipt extends GoodsReceipt {
  already_verified: boolean;
  delivery_recorded: boolean;
  requisition_transitioned: boolean;
  delivery_reason: string;
}

export const storesReceivingApi = {
  orders: (page: number, query = '', signal?: AbortSignal) => request<StoresPage<IntakeOrder>>(
    `/api/stores/purchase-orders/?${new URLSearchParams({ page: String(page), ...(query ? { q: query } : {}) })}`, { signal },
  ),
  order: (id: number) => request<IntakeOrderDetail>(`/api/stores/purchase-orders/${id}/`),
  receipts: (page: number, search = '', signal?: AbortSignal) => request<StoresPage<GoodsReceipt>>(
    `/api/stores/receipts/?${new URLSearchParams({ page: String(page), ...(search ? { search } : {}) })}`, { signal },
  ),
  create: (body: ReceiptInput) => request<GoodsReceipt>('/api/stores/receipts/', {
    method: 'POST', body: JSON.stringify(body),
  }),
  receipt: (id: number) => request<GoodsReceipt>(`/api/stores/receipts/${id}/`),
  edit: (id: number, body: Omit<ReceiptInput, 'purchase_order'>) => request<GoodsReceipt>(`/api/stores/receipts/${id}/`, {
    method: 'PATCH', body: JSON.stringify(body),
  }),
  verify: (id: number) => request<VerifiedReceipt>(`/api/stores/receipts/${id}/verify/`, { method: 'POST' }),
};

const orderLabels: Record<string, string> = {
  DISPATCHED: 'Dispatched', ACKNOWLEDGED: 'Acknowledged', DISPUTED: 'Disputed',
  PARTIALLY_RECEIVED: 'Partially received', RECEIVED: 'Received',
};

export function intakeOrderStatus(status: string): string {
  return orderLabels[status] ?? status;
}

export function receiptLinesError(lines: ReceiptLineInput[]): string {
  if (!lines.some(line => line.received_qty > 0)) return 'Enter a received quantity for at least one item.';
  for (const line of lines) {
    const { received_qty, accepted_qty, rejected_qty } = line;
    if (![received_qty, accepted_qty, rejected_qty].every(value => Number.isSafeInteger(value) && value >= 0)) {
      return 'Enter whole, nonnegative quantities.';
    }
    if (accepted_qty + rejected_qty !== received_qty) {
      return 'For each item, accepted and rejected quantities must add up to the received quantity.';
    }
  }
  return '';
}
