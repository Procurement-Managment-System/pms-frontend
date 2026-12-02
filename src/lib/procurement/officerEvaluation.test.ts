import { describe, expect, it } from 'vitest';
import type { SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import { bidTotal, evaluationNotes, lowestAmount, missingOfficerScores, nextStepFor, officerCriteriaProblems, rankBids, scoreKey, type OfficerCriteria } from './officerEvaluation.ts';

const quote = (id: number, supplier_name: string, amount: string): SupplierQuoteRecord => ({ id, supplier_name, amount, currency: 'KES', response: '', submitted_at: '2026-11-26T10:00:00Z', status: 'UNDER_EVALUATION' });
const quotes = [quote(1, 'Labtech Supplies', '1,240,000'), quote(2, 'Scientific Kenya', '1185000'), quote(3, 'EduLab Africa', '1310000')];
const criteria: OfficerCriteria = {
  technicalWeight: '70',
  financialWeight: '30',
  rows: [
    { key: 'spec', group: 'technical', name: 'Meets the specification', guidance: '', weight: '40' },
    { key: 'delivery', group: 'technical', name: 'Delivery time', guidance: '', weight: '30' },
    { key: 'warranty', group: 'technical', name: 'Warranty and support', guidance: '', weight: '30' },
    { key: 'price', group: 'financial', name: 'Price', guidance: '', weight: '100', auto: true },
  ],
};
const scores = {
  [scoreKey(1, 'spec')]: '85', [scoreKey(1, 'delivery')]: '70', [scoreKey(1, 'warranty')]: '80',
  [scoreKey(2, 'spec')]: '80', [scoreKey(2, 'delivery')]: '90', [scoreKey(2, 'warranty')]: '75',
  [scoreKey(3, 'spec')]: '90', [scoreKey(3, 'delivery')]: '60', [scoreKey(3, 'warranty')]: '85',
};

describe('officer evaluation scoring', () => {
  it('scores price automatically and ranks every bid side by side', () => {
    expect(lowestAmount(quotes)).toBe(1185000);
    expect(bidTotal(criteria, scores, quotes[1], 1185000)).toBeCloseTo(87.05, 2);
    expect(bidTotal(criteria, scores, quotes[0], 1185000)).toBeCloseTo(83.97, 2);
    expect(rankBids(criteria, scores, quotes).map((item) => item.quote.supplier_name)).toEqual(['Scientific Kenya', 'Labtech Supplies', 'EduLab Africa']);
    expect(missingOfficerScores(criteria, scores, quotes)).toBe(0);
    expect(missingOfficerScores(criteria, {}, quotes)).toBe(9);
  });

  it('checks the weights before the criteria are used', () => {
    expect(officerCriteriaProblems(criteria)).toEqual([]);
    expect(officerCriteriaProblems({ ...criteria, financialWeight: '20' })).toContain('The technical and financial groups must add up to 100%.');
    expect(officerCriteriaProblems({ ...criteria, rows: criteria.rows.map((row) => row.key === 'spec' ? { ...row, weight: '10' } : row) })).toContain('Technical criteria must add up to 100%.');
  });

  it('writes the full breakdown into the saved notes', () => {
    const notes = evaluationNotes(criteria, scores, quotes, 'award', quotes[1], 'Lowest price.');
    expect(notes).toContain('#1 Scientific Kenya');
    expect(notes).toContain('Recommendation: award to Scientific Kenya');
    expect(notes).toContain('Reason: Lowest price.');
  });

  it('says what happens next for each requisition', () => {
    const base = { requisition: 1, openSolicitation: null, evaluations: [], declaration: undefined, hasCriteria: false, closingLabel: () => '9 Dec 2026' };
    const closed = { id: 5, reference: 'RFQ-0088', title: '', requisition: 1, requisition_title: '', kind: 'RFQ' as const, instructions: '', closing_at: '', status: 'PUBLISHED' as const, effective_status: 'CLOSED' as const };
    expect(nextStepFor({ ...base, solicitation: null, openSolicitation: { ...closed, effective_status: 'PUBLISHED' }, quotes: undefined }).label).toBe('Waiting · RFQ closes 9 Dec 2026');
    expect(nextStepFor({ ...base, solicitation: closed, quotes: [{ ...quotes[0], status: 'SUBMITTED' }] }).label).toBe('1 · Open the bids');
    expect(nextStepFor({ ...base, solicitation: closed, quotes }).label).toBe('2 · Set the criteria');
    expect(nextStepFor({ ...base, solicitation: closed, quotes, hasCriteria: true }).label).toBe('3 · Score the bids');
    expect(nextStepFor({ ...base, solicitation: closed, quotes: [{ ...quotes[0], status: 'AWARDED' }] }).group).toBe('done');
  });
});
