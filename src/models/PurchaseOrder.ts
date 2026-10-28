/** View model used by the reusable purchase order table component. */
export interface PurchaseOrder {
  code: string;
  description: string;
  supplierName: string;
  total: string;
  lifecycle: string;
  receipt: string;
  exchange: string;
}
