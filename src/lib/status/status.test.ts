import { describe, expect, it } from 'vitest';
import {
  REQUISITION_STATUSES,
  budgetHealthStatus,
  contractStatus,
  purchaseOrderStatus,
  requisitionDisplayStatus,
  requisitionStatus,
  supportTicketStatus,
} from './index.ts';

describe('requisition statuses', () => {
  it('gives every backend status one label and tone', () => {
    expect(requisitionStatus('SUBMITTED')).toEqual({ label: 'Pending approval', tone: 'warning' });
    expect(requisitionStatus('VERIFIED')).toEqual({ label: 'Delivery verified', tone: 'success' });
    expect(requisitionStatus('RETURNED')).toEqual(requisitionStatus('RETURNED_FOR_REVISION'));
  });

  it('shows unknown statuses readably, in the neutral tone', () => {
    expect(requisitionStatus('ON_HOLD')).toEqual({ label: 'On hold', tone: 'neutral' });
    expect(requisitionStatus(undefined)).toEqual({ label: 'Unknown', tone: 'neutral' });
  });

  it('uses review tracking for rejected and returned drafts', () => {
    const draft = { status: 'DRAFT' };
    expect(requisitionDisplayStatus(draft, { latest_review: { decision: 'rejected' } })).toBe(
      REQUISITION_STATUSES.REJECTED,
    );
    expect(requisitionDisplayStatus(draft, { needs_changes: true })).toBe(
      REQUISITION_STATUSES.RETURNED_FOR_REVISION,
    );
    expect(requisitionDisplayStatus(draft)).toBe(REQUISITION_STATUSES.DRAFT);
  });
});

describe('other record types', () => {
  it('maps their statuses to tones', () => {
    expect(purchaseOrderStatus('Awaiting signature').tone).toBe('warning');
    expect(contractStatus('Expired').tone).toBe('danger');
    expect(supportTicketStatus('In Progress').label).toBe('In progress');
    expect(budgetHealthStatus('over-budget')).toEqual({ label: 'Over budget', tone: 'danger' });
  });
});
