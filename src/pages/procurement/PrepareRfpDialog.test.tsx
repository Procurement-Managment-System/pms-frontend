import { describe, expect, it } from 'vitest';
import { rfpProblems } from './PrepareRfpDialog.tsx';
import type { RfpDetails } from '../../api/procurement/quotationFiles.ts';

const valid: RfpDetails = {
  work_title: 'Science block rewiring', location: 'Science block', work_window: 'School holiday', finish_by: '2026-12-28',
  deliverables: [{ id: 'd1', name: 'Survey and work plan' }],
  submission_items: [{ id: 'a1', name: 'Method statement', required: true, criterion_id: 'c1' }],
  site_visit_at: '2026-12-11T10:00', questions_by: '2026-12-14T17:00',
  quality_weight: 70, price_weight: 30, pass_mark: 60,
  criteria: [{ id: 'c1', name: 'Method', weight: 35 }, { id: 'c2', name: 'Team', weight: 35 }],
};

describe('rfpProblems', () => {
  it('accepts a complete RFP', () => {
    expect(rfpProblems(valid)).toEqual([]);
  });

  it('asks for criteria that add up to the quality weight', () => {
    expect(rfpProblems({ ...valid, quality_weight: 80, price_weight: 20 }))
      .toEqual(['The quality criteria add up to 70, but quality is worth 80.']);
  });

  it('keeps the dates in order and the pass mark in range', () => {
    expect(rfpProblems({ ...valid, site_visit_at: '2026-12-15T10:00', pass_mark: 0 })).toEqual([
      'The pass mark must be between 1 and 100.',
      'The site visit must come before the last day for questions.',
    ]);
  });

  it('needs something to deliver and something to send', () => {
    expect(rfpProblems({ ...valid, deliverables: [], submission_items: [] })).toEqual([
      'Add at least one item under "What we need".',
      'Add at least one item suppliers must send in Part A.',
    ]);
  });
});
