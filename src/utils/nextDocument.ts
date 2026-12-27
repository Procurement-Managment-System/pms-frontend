/** What an award leads to: a purchase order for goods, a contract for services, or both. */
export type NextDocument = 'PURCHASE_ORDER' | 'CONTRACT' | 'BOTH';

/**
 * The backend's answer (B7, `next_document` on the award) when it gives one; until then, worked out from
 * the request type, the same way the Contracts page decides which requests need a contract.
 */
export function nextDocumentFor(requestType: string | null | undefined, fromBackend?: NextDocument | null): NextDocument {
  if (fromBackend) return fromBackend;
  if (requestType === 'services') return 'CONTRACT';
  if (requestType === 'mixed') return 'BOTH';
  return 'PURCHASE_ORDER';
}

/** Words for the next step, for headings and "what happens next" lists. */
export const nextDocumentWords: Record<NextDocument, { stage: string; sentence: string }> = {
  PURCHASE_ORDER: { stage: 'Purchase order', sentence: 'the purchase order' },
  CONTRACT: { stage: 'Contract', sentence: 'the contract' },
  BOTH: { stage: 'Contract & order', sentence: 'the contract for the services and the purchase order for the goods' },
};

/** The one follow-on document Procurement may choose (UAT 22 Dec): goods go on an order. */
export function documentChoices(requestType: string | null | undefined): Array<'PURCHASE_ORDER' | 'CONTRACT'> {
  if (requestType === 'services') return ['CONTRACT', 'PURCHASE_ORDER'];
  if (requestType === 'mixed') return ['PURCHASE_ORDER', 'CONTRACT'];
  return ['PURCHASE_ORDER'];
}
