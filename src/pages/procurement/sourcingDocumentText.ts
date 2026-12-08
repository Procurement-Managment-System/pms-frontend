import type { RfpDetails, RfqTerms } from '../../api/procurement/quotationFiles.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';

/**
 * Until the backend stores the RFQ terms (B17) and RFP details (B15), it drops those fields.
 * The forms still send them by name, and also write them into the document's instructions,
 * so suppliers see them on the preview, PDF and email today. Once B15 and B17 are done, stop
 * adding them to the instructions and show the saved fields instead.
 */
export const withInstructions = (lines: string[], instructions: string) =>
  [...lines.filter(Boolean), instructions.trim()].filter(Boolean).join('\n\n');

export function rfqTermsLines(terms: RfqTerms): string[] {
  return [
    terms.delivery_place.trim() && `Deliver to: ${terms.delivery_place.trim()}`,
    terms.price_valid_days ? `Prices must stay valid for ${terms.price_valid_days} days.` : '',
    terms.payment_terms.trim() && `Payment terms: ${terms.payment_terms.trim()}`,
  ].filter(Boolean);
}

export function rfpDetailsLines(details: RfpDetails): string[] {
  const where = [details.location.trim(), details.work_window.trim() && `during ${details.work_window.trim()}`]
    .filter(Boolean).join(', ');
  const scored = (id: string | null) => details.criteria.find((criterion) => criterion.id === id);
  const partA = details.submission_items.map((item) => {
    const criterion = scored(item.criterion_id);
    return `- ${item.name}${item.required ? '' : ' (optional)'}${criterion ? ` · scored under ${criterion.name}` : ''}`;
  });
  return [
    `The work: ${details.work_title.trim()}${where ? ` (${where})` : ''}${details.finish_by ? `. Finish by ${formatDate(details.finish_by)}.` : '.'}`,
    `What we need:\n${details.deliverables.map((item) => `- ${item.name}`).join('\n')}`,
    `What to send.\nPart A, your proposal (no prices here):\n${partA.join('\n')}\nPart B, your price: a price for each item in "What we need", your payment terms, and how long the price is valid. Part B is opened only after Part A is scored.`,
    `How we choose: quality ${details.quality_weight}%, price ${details.price_weight}%. Quality: ${details.criteria.map((criterion) => `${criterion.name} ${criterion.weight}`).join(', ')}. Pass mark: ${details.pass_mark} of 100 on quality. The lowest price gets the full ${details.price_weight}.`,
    [
      details.site_visit_at && `Site visit: ${formatDateTime(details.site_visit_at)}.`,
      details.questions_by && `Last questions: ${formatDateTime(details.questions_by)}.`,
    ].filter(Boolean).join(' '),
  ].filter(Boolean);
}
