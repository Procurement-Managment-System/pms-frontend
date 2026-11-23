import { request } from '../client.ts';

/** A single-source purchase recorded against an approved requisition (backend SingleSourcePurchase). */
export interface SingleSourcePurchaseRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  supplier: number;
  supplier_name: string;
  justification: string;
  procurement_method: 'single_source';
  recorded_by: number;
  recorded_at: string;
}

export interface SingleSourcePurchasePayload {
  requisition: number;
  supplier: number;
  justification: string;
}

export const singleSourceApi = {
  /**
   * Records an approved requisition's direct purchase from one supplier. The record is final:
   * the backend accepts it only for an approved request with no other sourcing, and an active supplier.
   */
  record: (payload: SingleSourcePurchasePayload) =>
    request<SingleSourcePurchaseRecord>('/api/requisitions/single-source/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
