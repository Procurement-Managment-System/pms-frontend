import type { RequisitionDraftItem } from '../api/requisitions/requisitions.ts';

type ServiceRequisition = {
  request_type?: string | null;
  items?: RequisitionDraftItem[];
  contract?: { id: number } | null;
};

/** Lines a service contract covers: every line on a services request, service lines on a mixed one. */
export function contractItems(record: ServiceRequisition): RequisitionDraftItem[] {
  const items = record.items ?? [];
  if (record.request_type === 'mixed') return items.filter((item) => item.item_type === 'services');
  return record.request_type === 'services' ? items : [];
}

/** Services requests, and Goods & services requests with service lines, that have no contract yet. */
export function needsContract(record: ServiceRequisition): boolean {
  if (record.contract) return false;
  if (record.request_type === 'services') return true;
  if (record.request_type !== 'mixed') return false;
  // List endpoints may omit lines; then assume the mixed request has services to contract.
  return !record.items || contractItems(record).length > 0;
}

/** The record as the contract screen should see it: goods lines of a mixed request removed. */
export const withContractItems = <T extends ServiceRequisition>(record: T): T =>
  record.request_type === 'mixed' ? { ...record, items: contractItems(record) } : record;

/** Sum of positive amounts, rounded to cents so milestone totals compare reliably. */
export const sumAmounts = (values: (string | number)[]) =>
  Math.round(values.reduce<number>((sum, value) => sum + (Number(value) > 0 ? Number(value) : 0), 0) * 100) / 100;
