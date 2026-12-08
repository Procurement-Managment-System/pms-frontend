import { InvoiceVerificationWorkspace } from '../components/finance/InvoiceVerificationWorkspace.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

/**
 * Supplier invoices for the CFO. Finance can't verify an invoice it recorded itself, so where
 * there is only one Finance officer the CFO is the independent verifier.
 */
export function CfoInvoiceVerificationPage() {
  return (
    <DashboardPageLayout
      eyebrow="Executive / Supplier invoices"
      title="Supplier invoices"
      description="Verify supplier invoices recorded by Finance. You can't verify an invoice you recorded yourself."
      className="finance-dashboard"
    >
      <InvoiceVerificationWorkspace showDocumentVerification={false} />
    </DashboardPageLayout>
  );
}
