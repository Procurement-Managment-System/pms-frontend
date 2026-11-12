import type { ProcurementRuleRecord } from '../../api/configuration/procurementRules.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { CompetitiveSourcingWorkspace } from './CompetitiveSourcingWorkspace.tsx';

export function ProcurementMethodAssignment({
  record,
  existingSolicitation,
  onClose,
}: {
  record: RequisitionRecord;
  rules: ProcurementRuleRecord[];
  existingSolicitation?: SolicitationRecord;
  onClose: () => void;
  onComplete: (solicitation: SolicitationRecord) => void;
}) {
  return (
    <CompetitiveSourcingWorkspace
      initialIds={[record.id]}
      existing={existingSolicitation}
      onBack={onClose}
    />
  );
}
