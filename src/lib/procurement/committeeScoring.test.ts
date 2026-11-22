import { describe, expect, it } from 'vitest';
import type { CommitteeCriterion } from '../../api/procurement/committee.ts';
import { criteriaProblems, draftKey, missingScores, scoresFromDraft, scoringComplete, weightedTotal, type DraftScores } from './committeeScoring.ts';

const criteria: CommitteeCriterion[] = [
  { id: 1, section: 'technical', name: 'Specification fit', weight: '60', guidance: '' },
  { id: 2, section: 'technical', name: 'Experience', weight: '40', guidance: '' },
  { id: 3, section: 'commercial', name: 'Price', weight: '100', guidance: '' },
];
const draft: DraftScores = {
  [draftKey(11, 1)]: { score: '80', comment: '' },
  [draftKey(11, 2)]: { score: '50', comment: 'Two similar contracts' },
  [draftKey(11, 3)]: { score: '90', comment: '' },
};

describe('committee scoring', () => {
  it('weights criteria within sections, then sections within the total', () => {
    // technical 0.6×80 + 0.4×50 = 68; total 0.7×68 + 0.3×90 = 74.6
    expect(weightedTotal(draft, 11, criteria, '70', '30')).toBeCloseTo(74.6);
  });

  it('gives no total until every criterion is scored', () => {
    const partial = { ...draft, [draftKey(11, 3)]: { score: '', comment: '' } };
    expect(weightedTotal(partial, 11, criteria, '70', '30')).toBeNull();
    expect(scoringComplete(partial, [11], criteria)).toBe(false);
    expect(missingScores(partial, [11, 12], criteria)).toBe(4);
    expect(scoringComplete(draft, [11], criteria)).toBe(true);
  });

  it('sends only the scores that were touched', () => {
    expect(scoresFromDraft(draft, [11, 12], criteria)).toEqual([
      { quote: 11, criterion: 1, score: '80', comment: '' },
      { quote: 11, criterion: 2, score: '50', comment: 'Two similar contracts' },
      { quote: 11, criterion: 3, score: '90', comment: '' },
    ]);
  });

  it('explains what stops a criteria set from being saved', () => {
    const rows = [
      { key: 'a', section: 'technical' as const, name: 'Fit', weight: '70', guidance: '' },
      { key: 'b', section: 'commercial' as const, name: '', weight: '100', guidance: '' },
    ];
    expect(criteriaProblems(rows, '60', '30')).toEqual([
      'Technical and commercial weights must add up to 100% (now 90%).',
      'Every criterion needs a name.',
      'Technical criterion weights must add up to 100% (now 70%).',
    ]);
    expect(criteriaProblems([{ ...rows[0], weight: '100' }, { ...rows[1], name: 'Price' }], '60', '40')).toEqual([]);
  });
});
