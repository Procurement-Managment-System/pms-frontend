import { describe, expect, it } from 'vitest';
import { foldCatalogueRequests, type RequisitionRecord } from './requisitions.ts';

const record = (fields: object) => ({ routing_mode: 'catalogue', ...fields }) as RequisitionRecord;
const parent = (status: string, can_correct = false) =>
  record({ id: 2, status, catalogue_workflow: { groups: [{ can_correct }, { can_correct: false }] } });
const followOn = (id: number, status: string) =>
  record({ id, status, routing_mode: 'legacy', catalogue_parent: 2 });

describe('foldCatalogueRequests', () => {
  it('shows a request as returned while any group waits for the requester', () => {
    const [shown] = foldCatalogueRequests([parent('SUBMITTED', true)]);
    expect(shown).toMatchObject({
      status: 'RETURNED_FOR_REVISION',
      status_display: 'Returned for revision',
    });
  });

  it('leaves a request under review unchanged', () => {
    const waiting = parent('SUBMITTED');
    expect(foldCatalogueRequests([waiting])).toEqual([waiting]);
  });

  it.each([
    [['APPROVED', 'APPROVED'], 'APPROVED'],
    [['VERIFIED', 'RECEIVED'], 'APPROVED'],
    [['VERIFIED', 'DELIVERED'], 'DELIVERED'],
    [['VERIFIED', 'VERIFIED'], 'VERIFIED'],
    [['VERIFIED', 'DISPUTED'], 'DISPUTED'],
  ])('counts an approved request once, with follow-ons %j as %s', (statuses, expected) => {
    const shown = foldCatalogueRequests([
      ...statuses.map((status, index) => followOn(index + 3, status)),
      parent('COMPLETED'),
    ]);
    expect(shown.map(({ id, status }) => ({ id, status }))).toEqual([{ id: 2, status: expected }]);
  });

  it('keeps a follow-on request whose parent is not in the list', () => {
    expect(foldCatalogueRequests([followOn(3, 'APPROVED')])).toHaveLength(1);
  });
});
