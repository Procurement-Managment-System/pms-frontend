import type { SourcingKind } from '../../api/procurement/solicitations.ts';

export const sourcingLabels: Record<SourcingKind, string> = {
  RFQ: 'Request for quotation',
  RFP: 'Request for proposal',
  OPEN_TENDER: 'Open tender',
  RESTRICTED_TENDER: 'Restricted tender',
  DIRECT: 'Direct procurement',
};
