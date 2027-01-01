import { describe, expect, it } from 'vitest';
import type { BidEvaluationRecord, ProcurementSolicitationRecord } from '../../api/procurement/evaluations.ts';
import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { nextProcurementStep } from './nextStep.ts';

const record = (overrides: Partial<RequisitionRecord> = {}) => ({ id: 42, status: 'APPROVED', sourcing_status: 'APPROVED', procurement_rule: 1, single_source_purchase: null, ...overrides }) as RequisitionRecord;
const solicitation = (effective_status: ProcurementSolicitationRecord['effective_status']) => ({ id: 5, requisition: 42, effective_status }) as ProcurementSolicitationRecord;
const evaluation = (recommendation: BidEvaluationRecord['recommendation']) => ({ id: 3, requisition: 42, recommendation }) as BidEvaluationRecord;
const order = (delivery_status: PurchaseOrderRecord['delivery_status']) => ({ id: 1, requisition: 42, delivery_status }) as PurchaseOrderRecord;
const none = { solicitations: [], evaluations: [], orders: [] };

describe('nextProcurementStep', () => {
  it('starts with the sourcing method', () => {
    expect(nextProcurementStep(record({ sourcing_status: 'NOT_ASSIGNED' }), none).label).toBe('Assign method');
    expect(nextProcurementStep(record({ sourcing_status: 'PENDING_APPROVAL' }), none)).toMatchObject({ label: 'Method awaiting approval', tone: 'waiting' });
  });

  it('follows a competitive RFQ through bidding, evaluation and award', () => {
    expect(nextProcurementStep(record(), none)).toMatchObject({ label: 'Prepare RFQ', stage: 'Sourcing' });
    expect(nextProcurementStep(record(), { ...none, solicitations: [solicitation('PUBLISHED')] })).toMatchObject({ label: 'Bids open', tone: 'waiting' });
    expect(nextProcurementStep(record(), { ...none, solicitations: [solicitation('CLOSED')] })).toMatchObject({ label: 'Evaluate bids', stage: 'Review' });
    expect(nextProcurementStep(record(), { ...none, solicitations: [solicitation('CLOSED')], evaluations: [evaluation('award')] })).toMatchObject({ label: 'Track CFO decision', stage: 'Award' });
    expect(nextProcurementStep(record(), { ...none, solicitations: [solicitation('CLOSED')], evaluations: [evaluation('rebid')] }).label).toBe('Track CFO decision');
  });

  it('moves to the purchase order or contract once the CFO finalizes the award, even after a split committee', () => {
    const closed = { ...none, solicitations: [solicitation('CLOSED')], evaluations: [evaluation('review')] };
    expect(nextProcurementStep(record(), closed).label).toBe('Track CFO decision');
    const awarded = record({ purchase_order_award: { award_id: 1 } } as Partial<RequisitionRecord>);
    expect(nextProcurementStep(awarded, closed)).toMatchObject({ label: 'Create purchase order', page: 'Create Purchase Order', tone: 'action' });
    const contract = record({ contract_award: { next_document: 'CONTRACT' } } as Partial<RequisitionRecord>);
    expect(nextProcurementStep(contract, closed)).toMatchObject({ label: 'Prepare contract', page: 'Contracts' });
  });

  it('sends single-source requests straight to the purchase order', () => {
    expect(nextProcurementStep(record({ single_source_purchase: { id: 1, supplier: 3, supplier_name: 'ChemLab', justification: 'Sole agent' } }), none).page).toBe('Create Purchase Order');
  });

  it('tracks or resends an existing order', () => {
    expect(nextProcurementStep(record(), { ...none, orders: [order('SENT')] })).toMatchObject({ label: 'Track order', tone: 'done' });
    expect(nextProcurementStep(record(), { ...none, orders: [order('FAILED')] })).toMatchObject({ label: 'Resend order', tone: 'action' });
  });
});

it('routes a direct proposal to orders only once the response is ready', () => {
  const doc = { ...solicitation('CLOSED'), kind: 'RFP' as const, invitation_mode: 'DIRECT' as const };
  const next = (has_responses: boolean) => nextProcurementStep(record(), { ...none, solicitations: [{ ...doc, has_responses }] });
  expect(next(false)).toMatchObject({ tone: 'waiting' });
  expect(next(true)).toMatchObject({ page: 'Purchase Orders', stage: 'Direct' });
});
