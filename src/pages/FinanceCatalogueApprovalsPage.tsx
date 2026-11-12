import { CatalogueManagement } from '../components/system-admin/CatalogueManagement.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';

export function FinanceCatalogueApprovalsPage() {
  return (
    <DashboardPageLayout
      eyebrow="Finance / Approvals"
      title="Catalogue approvals"
      description="Review catalogue documents, categories and individual items before they become available in Item Categorization."
    >
      <CatalogueManagement review />
      <OrganisationApprovalRequests catalogueOnly />
    </DashboardPageLayout>
  );
}
