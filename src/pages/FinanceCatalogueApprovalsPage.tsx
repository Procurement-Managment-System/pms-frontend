import { CatalogueManagement } from '../components/system-admin/CatalogueManagement.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';
import '../styles/financeCatalogueApprovals.css';

export function FinanceCatalogueApprovalsPage() {
  return (
    <DashboardPageLayout
      eyebrow="Finance / Approvals"
      title="Catalogue approvals"
      description="."
    >
      <CatalogueManagement review financeVariant />
      <OrganisationApprovalRequests catalogueOnly financeVariant />
    </DashboardPageLayout>
  );
}
