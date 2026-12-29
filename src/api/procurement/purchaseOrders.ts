import { download, request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type PurchaseOrderDeliveryStatus = 'PENDING' | 'SENT' | 'FAILED';
export type PurchaseOrderStatus = 'GENERATED' | 'DISPATCHED' | 'ACKNOWLEDGED' | 'DISPUTED' | 'PARTIALLY_RECEIVED' | 'RECEIVED';
export type PurchaseOrderReceivingStatus = 'NOT_RECEIVED' | 'PARTIALLY_RECEIVED' | 'RECEIVED';
export type DeliveryUpdateStatus = 'SCHEDULED' | 'DISPATCHED' | 'IN_TRANSIT' | 'DELAYED' | 'DELIVERED';

export interface PurchaseOrderDeliveryUpdate {
  id: number;
  status: DeliveryUpdateStatus;
  expected_date: string | null;
  actual_date: string | null;
  carrier_or_reference: string;
  delay_reason: string;
  note: string;
  created_at: string;
}

export interface PurchaseOrderRecord {
  id: number;
  reference: string;
  status: PurchaseOrderStatus;
  receiving_status?: PurchaseOrderReceivingStatus;
  requisition: number;
  supplier: number;
  quote?: number | null;
  supplier_name: string;
  supplier_email: string;
  requisition_title: string;
  department_name: string;
  lines: Array<{ requisition_item: number; name: string; item_code?: string; details: string; quantity: number; unit: string; unit_price: string; total: string }>;
  total: string;
  currency: string;
  delivery_address: string;
  expected_delivery_date: string | null;
  terms: string;
  generated_at: string;
  delivery_status: PurchaseOrderDeliveryStatus;
  delivery_attempts: number;
  signing_state: 'UNSIGNED' | 'PENDING_CFO' | 'SIGNED';
  requires_cfo_signature?: boolean;
  signed_by: number | null;
  signed_at: string | null;
  distribution_recipient_ids: number[];
  last_error: string;
  dispatched_at: string | null;
  dispatched_by: number | null;
  latest_delivery_update: { status: string; expected_date: string | null; actual_date: string | null; note: string } | null;
}

export interface PurchaseOrderCreatePayload {
  supplier: number;
  quote?: number;
  priced_items_only?: boolean;
  line_prices?: Array<{ requisition_item: number; unit_price: string }>;
  delivery_address?: string;
  expected_delivery_date?: string | null;
  terms?: string;
}

export const purchaseOrdersApi = {
  recipients: () => request<Array<{ id: number; name: string; email: string; roles: Array<'store' | 'finance'> }>>('/api/purchase-orders/recipients/'),
  signatureStatus: () => request<{ configured: boolean }>('/api/purchase-orders/signature/'),
  saveSignature: (file: File) => { const body = new FormData(); body.append('signature', file); return request<{ configured: boolean }>('/api/purchase-orders/signature/', { method: 'PUT', body }); },
  uploadDocument: (id: number, file: File) => { const body = new FormData(); body.append('document', file); return request<PurchaseOrderRecord>(`/api/purchase-orders/${id}/document/`, { method: 'PUT', body }); },
  signing: (id: number, action: 'sign' | 'request_cfo') => request<PurchaseOrderRecord>(`/api/purchase-orders/${id}/signing/`, { method: 'POST', body: JSON.stringify({ action }) }),
  downloadDocument: (order: PurchaseOrderRecord) => download(`/api/purchase-orders/${order.id}/document/`, `${order.reference}.pdf`),
  downloadTemplate: (order: PurchaseOrderRecord) => download(`/api/purchase-orders/${order.id}/template/`, `${order.reference}.xlsx`),
  list: (signal?: AbortSignal) => listRecords<PurchaseOrderRecord>('/api/purchase-orders/', signal),
  generate: (requisitionId: number, payload: PurchaseOrderCreatePayload) =>
    request<PurchaseOrderRecord>(`/api/requisitions/${requisitionId}/purchase-order/generate/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  dispatch: (id: number, recipients: number[] = []) =>
    request<PurchaseOrderRecord>(`/api/purchase-orders/${id}/dispatch/`, { method: 'POST', body: JSON.stringify({ recipients }) }),
  update: (id: number, payload: Partial<PurchaseOrderCreatePayload>) =>
    request<PurchaseOrderRecord>(`/api/purchase-orders/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  detail: (id: number, signal?: AbortSignal) => request<PurchaseOrderRecord>(`/api/purchase-orders/${id}/`, { signal }),
  deliveryUpdates: (id: number, signal?: AbortSignal) =>
    listRecords<PurchaseOrderDeliveryUpdate>(`/api/purchase-orders/${id}/delivery-updates/`, signal),
};
