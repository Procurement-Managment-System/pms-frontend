import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export interface StockItem {
  id: number;
  item_name: string;
  unit: string;
  quantity_on_hand: number;
  average_unit_cost: string;
  reorder_level: number | null;
}

export interface StockMovement {
  id: number;
  direction: 'IN' | 'OUT';
  movement_type: string;
  quantity: number;
  unit_cost: string | null;
  balance_after: number;
  created_at: string;
  note: string;
}

export interface StockIssueInput {
  department: number;
  cost_center?: number;
  requisition?: number;
  notes: string;
  lines: { stock_item: number; quantity: number }[];
}

export interface StockIssue {
  id: number;
  number: string;
  department: number;
  issued_at: string;
  notes: string;
  lines: { id: number; item_name: string; quantity: number; line_value: string }[];
}

export interface StockAdjustment {
  stock_item?: number;
  item_name?: string;
  unit?: string;
  quantity_delta: number;
  unit_cost?: string;
  reason: string;
}

export function stockShortageMessage(body: unknown): string {
  if (!body || typeof body !== 'object' || !('insufficient_stock' in body) || !Array.isArray(body.insufficient_stock)) return '';
  return body.insufficient_stock.map(line => {
    if (!line || typeof line !== 'object' || !('available' in line)) return '';
    return `Only ${line.available} units are available for stock item ${line.stock_item}; ${line.requested} requested.`;
  }).filter(Boolean).join(' ');
}

export const storesStockApi = {
  items: (q: string, low: boolean, signal?: AbortSignal) =>
    listRecords<StockItem>(`/api/stores/stock/?${new URLSearchParams({ q, ...(low ? { low_stock: 'true' } : {}) })}`, signal),
  item: (id: number) => request<StockItem>(`/api/stores/stock/${id}/`),
  reorder: (id: number, reorder_level: number | null) =>
    request<StockItem>(`/api/stores/stock/${id}/`, { method: 'PATCH', body: JSON.stringify({ reorder_level }) }),
  movements: (id: number) => listRecords<StockMovement>(`/api/stores/stock/${id}/movements/`),
  issues: (signal?: AbortSignal) => listRecords<StockIssue>('/api/stores/issues/', signal),
  issue: (id: number) => request<StockIssue>(`/api/stores/issues/${id}/`),
  recordIssue: (body: StockIssueInput) => request<StockIssue>('/api/stores/issues/', { method: 'POST', body: JSON.stringify(body) }),
  adjust: (body: StockAdjustment) => request<StockMovement>('/api/stores/stock/adjustments/', { method: 'POST', body: JSON.stringify(body) }),
  departments: (signal?: AbortSignal) => listRecords<{ id: number; name: string }>('/api/departments/', signal),
};
