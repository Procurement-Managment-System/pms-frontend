import type { RequisitionDraftItem } from '../api/requisitions/requisitions.ts';

type ServiceRequisition = {
  request_type?: string | null;
  items?: RequisitionDraftItem[];
  contract_award?: { next_document?: string; supplier_id: number } | null;
  contract?: { id: number } | null;
};

/** Explicit contract awards cover every line. Legacy mixed awards split by type. */
export function contractItems(record: ServiceRequisition): RequisitionDraftItem[] {
  const items = record.items ?? [];
  if (record.contract_award?.next_document === 'CONTRACT') return items;
  if (record.request_type === 'mixed') return items.filter((item) => item.item_type === 'services');
  return record.request_type === 'services' ? items : [];
}

/** Explicit contract awards or legacy requests with services. */
export function needsContract(record: ServiceRequisition): boolean {
  if (record.contract) return false;
  if (record.contract_award?.next_document === 'CONTRACT') return true;
  if (record.request_type === 'services') return true;
  if (record.request_type !== 'mixed') return false;
  // List endpoints may omit lines; then assume the mixed request has services to contract.
  return !record.items || contractItems(record).length > 0;
}

/** Restrict only legacy mixed awards to service lines. */
export const withContractItems = <T extends ServiceRequisition>(record: T): T =>
  record.request_type === 'mixed' ? { ...record, items: contractItems(record) } : record;

/** Sum of positive amounts, rounded to cents so milestone totals compare reliably. */
export const sumAmounts = (values: (string | number)[]) =>
  Math.round(values.reduce<number>((sum, value) => sum + (Number(value) > 0 ? Number(value) : 0), 0) * 100) / 100;
