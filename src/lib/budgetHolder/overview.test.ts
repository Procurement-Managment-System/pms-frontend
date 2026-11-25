import { describe, expect, it } from 'vitest';
import {
  fromCents, isBudgetAlert, parseRequestStatusGroup, requestStatusCounts, requestStatusGroup, toCents, usedPercent,
} from './overview.ts';

const statuses = ['DRAFT', 'SUBMITTED', 'RETURNED_FOR_REVISION', 'REJECTED', 'APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'];

describe('request status groups', () => {
  it('puts every status in exactly one group, so the legend adds up to the total', () => {
    const records = statuses.flatMap((status) => [{ status, can_review: true }, { status, can_review: false }]);
    const counts = requestStatusCounts(records);
    expect(counts.reduce((sum, item) => sum + item.value, 0)).toBe(records.length);
  });

  it('separates requests awaiting this holder from those with other approvers', () => {
    expect(requestStatusGroup({ status: 'SUBMITTED', can_review: true })).toBe('awaiting');
    expect(requestStatusGroup({ status: 'SUBMITTED', can_review: false })).toBe('other-approvers');
    expect(requestStatusGroup({ status: 'DELIVERED', can_review: false })).toBe('approved');
    expect(requestStatusGroup({ status: 'RETURNED_FOR_REVISION', can_review: false })).toBe('returned');
    expect(requestStatusGroup({ status: 'REJECTED', can_review: false })).toBe('rejected');
  });

  it('lists Other only when it has requests', () => {
    expect(requestStatusCounts([{ status: 'APPROVED', can_review: false }]).map(({ key }) => key)).not.toContain('other');
    expect(requestStatusCounts([{ status: 'DRAFT', can_review: false }]).find(({ key }) => key === 'other')?.value).toBe(1);
  });

  it('reads only known filters from the address', () => {
    expect(parseRequestStatusGroup('rejected')).toBe('rejected');
    expect(parseRequestStatusGroup('everything')).toBeNull();
    expect(parseRequestStatusGroup(null)).toBeNull();
  });
});

describe('budget alerts', () => {
  it('recognises alerts by the budget_exhaustion event', () => {
    expect(isBudgetAlert({ event: 'budget_exhaustion', related_type: 'configuration.BudgetItem' })).toBe(true);
    expect(isBudgetAlert({ event: 'budget_exhaustion', related_type: '' })).toBe(true);
  });

  it('falls back to the budget item for alerts stored with the general event', () => {
    expect(isBudgetAlert({ event: 'general', related_type: 'configuration.BudgetItem' })).toBe(true);
    expect(isBudgetAlert({ event: 'general', related_type: ' configuration.budgetitem ' })).toBe(true);
    expect(isBudgetAlert({ event: 'general', related_type: 'requisitions.requisition' })).toBe(false);
  });

  it('ignores other events, even about a budget item', () => {
    expect(isBudgetAlert({ event: 'approval_request', related_type: 'requisitions.requisition' })).toBe(false);
    expect(isBudgetAlert({ event: 'low_stock', related_type: 'configuration.BudgetItem' })).toBe(false);
  });
});

describe('exact budget maths', () => {
  it('keeps cents exact where floating point would drift', () => {
    const allocated = toCents('516600000.10')!;
    const committed = toCents('0.20')!;
    const spent = toCents('0.30')!;
    expect(fromCents(allocated - committed - spent)).toBe('516599999.60');
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(fromCents(toCents('0.10')! + toCents('0.20')!)).toBe('0.30');
  });

  it('measures use as committed plus spent over allocated', () => {
    expect(usedPercent('250000.00', '250000.00', '1000000.00')).toBe(50);
    expect(usedPercent('1.00', '0.00', '3.00')).toBe(33.3);
    expect(usedPercent('2.00', '0.00', '3.00')).toBe(66.7);
    expect(usedPercent('0.00', '0.00', '0.00')).toBeNull();
  });
});
