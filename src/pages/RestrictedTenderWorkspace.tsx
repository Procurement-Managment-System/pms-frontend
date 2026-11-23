import type { ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import type { ProcurementSupplier } from '../api/suppliers.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { CompetitiveSourcingWorkspace } from './procurement/CompetitiveSourcingWorkspace.tsx';

type Props = {
  records: RequisitionRecord[];
  suppliers: ProcurementSupplier[];
  suppliersLoading: boolean;
  suppliersError: string;
  rules: ProcurementRuleRecord[];
  rulesLoading: boolean;
  rulesError: string;
  onBack: () => void;
  onViewDrafts: () => void;
};

export function RestrictedTenderWorkspace({ onBack }: Props) {
  return <CompetitiveSourcingWorkspace initialKind="RESTRICTED_TENDER" onBack={onBack} />;
}
export function OpenTenderWorkspace({ onBack }: Props) {
  return <CompetitiveSourcingWorkspace initialKind="OPEN_TENDER" onBack={onBack} />;
}
