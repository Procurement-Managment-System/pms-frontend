import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import type { SolicitationRecord } from '../api/procurement/solicitations.ts';

export const ungroupedKey = '__ungrouped__';

export function sourcingGroup(record: RequisitionRecord) {
  const label = record.category?.trim() || record.cost_centre?.trim() || 'Uncategorised';
  return { key: label.toLocaleLowerCase(), label };
}

export function availableSourcingRequests(records: RequisitionRecord[], documents: SolicitationRecord[]) {
  const occupied = new Set(documents.flatMap((document) => document.requisition_ids?.length
    ? document.requisition_ids : [document.requisition]));
  return records.filter((record) => record.status === 'APPROVED' && !record.is_archived
    && !record.single_source_purchase && !occupied.has(record.id)
    && !/single|direct/i.test(record.procurement_method || ''));
}

export function sourcingSummary(records: RequisitionRecord[], documents: SolicitationRecord[]) {
  const routes = new Map(documents.flatMap((document) =>
    (document.requisition_ids?.length ? document.requisition_ids : [document.requisition])
      .map((id) => [id, document.kind] as const)));
  const summary = { active: 0, competitive: 0, tender: 0, direct: 0 };
  for (const record of records) {
    if (record.status !== 'APPROVED' || record.is_archived) continue;
    const method = routes.get(record.id) || record.procurement_method || '';
    if (method || record.single_source_purchase || record.procurement_rule
      || (record.sourcing_status && record.sourcing_status !== 'NOT_ASSIGNED')) summary.active++;
    if (/rfq|quotation|rfp|proposal/i.test(method)) summary.competitive++;
    if (/tender/i.test(method)) summary.tender++;
    if (/single|direct/i.test(method) || record.single_source_purchase) summary.direct++;
  }
  return summary;
}
