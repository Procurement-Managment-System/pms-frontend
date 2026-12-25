import { CatalogueDecisionHistory } from './CatalogueDecisionHistory.tsx';
import { CatalogueDecisionQueue } from './CatalogueDecisionQueue.tsx';
import { CatalogueRequisitionsTable } from './CatalogueRequisitionsTable.tsx';

/**
 * Catalogue requisitions on an approvals page: one Requisitions table, or the
 * pending list with what can be followed and the person's decisions.
 */
export function CatalogueApprovalsSection({ table, title = "Requisitions" }: { table: boolean; title?: string }) {
  return table ? (
    <CatalogueRequisitionsTable title={title} />
  ) : (
    <>
      <CatalogueDecisionQueue showFollowing />
      <CatalogueDecisionHistory />
    </>
  );
}
