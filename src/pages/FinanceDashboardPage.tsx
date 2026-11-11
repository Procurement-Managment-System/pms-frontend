import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';

export function FinanceDashboardPage({ onOpenBudget }: { onOpenBudget: (tab: 'Allocated Budget' | 'Committed Budget') => void; audience?: 'finance' | 'budget-holder' }) {
  return <ProcurementDashboardDesign audience="finance" onApprovals={() => onOpenBudget('Committed Budget')} onPurchaseOrders={() => onOpenBudget('Allocated Budget')} />;
}
