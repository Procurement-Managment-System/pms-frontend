import { isDirectResponse, responsesReady } from '../../api/procurement/evaluations.ts';
import type { BidEvaluationRecord, ProcurementSolicitationRecord } from '../../api/procurement/evaluations.ts';
import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

/** A workflow stage, as used by the procurement workflow bar, or a page name. */
export type ProcurementNextStep = {
  label: string;
  /** Workflow-bar stage to open (e.g. 'Award'); used when the caller can open stages. */
  stage?: string;
  /** Page to open when no stage applies. */
  page: string;
  tone: 'action' | 'waiting' | 'done';
};

/**
 * What the procurement officer has to do next for an approved requisition,
 * worked out from its sourcing method, its RFQ/tender, the evaluations and any purchase order.
 */
export function nextProcurementStep(
  record: RequisitionRecord,
  context: {
    solicitations: ProcurementSolicitationRecord[];
    evaluations: BidEvaluationRecord[];
    orders: PurchaseOrderRecord[];
  },
): ProcurementNextStep {
  const order = context.orders.find((item) => item.requisition === record.id);
  if (order) {
    return order.delivery_status === 'SENT'
      ? { label: 'Track order', stage: 'Delivery', page: 'Purchase Order Tracking', tone: 'done' }
      : { label: order.delivery_status === 'FAILED' ? 'Resend order' : 'Send order', stage: 'Delivery', page: 'Purchase Order Tracking', tone: 'action' };
  }
  if (record.sourcing_status === 'PENDING_APPROVAL') return { label: 'Method awaiting approval', page: 'Requisitions', tone: 'waiting' };
  if (record.sourcing_status === 'REJECTED') return { label: 'Choose another method', page: 'Requisitions', tone: 'action' };
  if (!record.sourcing_status || record.sourcing_status === 'NOT_ASSIGNED' || record.sourcing_status === 'DRAFT') {
    return { label: 'Assign method', page: 'Requisitions', tone: 'action' };
  }
  if (record.single_source_purchase) return { label: 'Create purchase order', page: 'Create Purchase Order', tone: 'action' };

  const solicitation = context.solicitations.find((item) => item.requisition === record.id);
  if (!solicitation) return { label: 'Prepare RFQ', stage: 'Sourcing', page: 'Sourcing & RFQs', tone: 'action' };
  if (solicitation.effective_status === 'DRAFT') return { label: 'Publish RFQ', stage: 'Sourcing', page: 'Sourcing & RFQs', tone: 'action' };
  if (solicitation.effective_status === 'PUBLISHED') return { label: 'Bids open', stage: 'Sourcing', page: 'Sourcing & RFQs', tone: 'waiting' };

  if (isDirectResponse(solicitation)) {
    if (record.contract_award?.next_document === 'CONTRACT') return { label: 'Prepare contract', page: 'Contracts', tone: 'action' };
    if (record.purchase_order_award) return { label: 'Create purchase order', page: 'Create Purchase Order', tone: 'action' };
    return responsesReady(solicitation)
      ? { label: 'Review direct response', stage: 'Direct', page: 'Purchase Orders', tone: 'action' }
      : { label: 'Awaiting response', page: 'Sourcing & RFQs', tone: 'waiting' };
  }

  const documents = context.solicitations.filter(item => item.requisition === record.id);
  const evaluations = context.evaluations.filter(item => item.requisition === record.id &&
    (item.solicitation === solicitation.id || (!item.solicitation && documents.length === 1)));
  if (evaluations.length === 0) return { label: 'Evaluate bids', stage: 'Review', page: 'Bid Evaluation', tone: 'action' };
  // Once the CFO finalizes the award, the request carries the document it leads to.
  if (record.contract_award?.next_document === 'CONTRACT') return { label: 'Prepare contract', page: 'Contracts', tone: 'action' };
  if (record.purchase_order_award) return { label: 'Create purchase order', page: 'Create Purchase Order', tone: 'action' };
  return { label: 'Track CFO decision', stage: 'Award', page: 'Bid Evaluation', tone: 'waiting' };
}
