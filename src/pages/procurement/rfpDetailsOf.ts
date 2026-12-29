import type { QuotationFile, RfpDetails } from '../../api/procurement/quotationFiles.ts';

/** The saved RFP details, or null while the backend does not return them yet (B15). */
export function rfpDetailsOf(file: QuotationFile): RfpDetails | null {
  const { content } = file;
  if (content.kind !== 'RFP' || !content.work_title || !content.deliverables?.length) return null;
  return {
    work_title: content.work_title,
    overview: content.overview,
    location: content.location ?? '',
    work_window: content.work_window ?? '',
    finish_by: content.finish_by ?? null,
    deliverables: content.deliverables,
    submission_items: content.submission_items ?? [],
    site_visit_at: content.site_visit_at ?? null,
    questions_by: content.questions_by ?? null,
    quality_weight: content.quality_weight ?? 0,
    price_weight: content.price_weight ?? 0,
    pass_mark: content.pass_mark ?? 0,
    criteria: content.criteria ?? [],
  };
}
