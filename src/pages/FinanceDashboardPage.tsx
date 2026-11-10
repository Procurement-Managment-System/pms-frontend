import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';

export function FinanceDashboardPage({ onOpenBudget }: { onOpenBudget: (tab: 'Allocated Budget' | 'Committed Budget') => void; audience?: 'finance' | 'budget-holder' }) {
  return <DashboardPageLayout eyebrow="Home / Dashboard" title="Overview" description="A quick look at your procurements, approvals and spend." className="finance-dashboard" showHeader={false}>
    <ProcurementDashboardDesign audience="finance" onApprovals={() => onOpenBudget('Committed Budget')} onPurchaseOrders={() => onOpenBudget('Allocated Budget')} />
  </DashboardPageLayout>;
}
