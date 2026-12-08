import type { RfpDetails } from '../../api/procurement/quotationFiles.ts';

/** The checks the backend will also make (B15), so the officer sees every problem before saving. */
export function rfpProblems(details: RfpDetails): string[] {
  const named = <T extends { name: string }>(rows: T[]) => rows.filter((row) => row.name.trim());
  const criteriaTotal = details.criteria.reduce((sum, criterion) => sum + criterion.weight, 0);
  return [
    !details.work_title.trim() && 'Enter what the work is.',
    !named(details.deliverables).length && 'Add at least one item under "What we need".',
    !named(details.submission_items).length && 'Add at least one item suppliers must send in Part A.',
    !named(details.criteria).length && 'Add at least one quality criterion.',
    named(details.criteria).length > 0 && criteriaTotal !== details.quality_weight &&
      `The quality criteria add up to ${criteriaTotal}, but quality is worth ${details.quality_weight}.`,
    (details.pass_mark < 1 || details.pass_mark > 100) && 'The pass mark must be between 1 and 100.',
    details.site_visit_at && details.questions_by && details.site_visit_at > details.questions_by &&
      'The site visit must come before the last day for questions.',
  ].filter((problem): problem is string => Boolean(problem));
}
