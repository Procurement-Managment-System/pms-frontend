import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';

export function FinanceDashboardPage({ onOpenApprovals, onOpenPayments }: { onOpenApprovals: () => void; onOpenPayments: () => void }) {
  return <ProcurementDashboardDesign audience="finance" onApprovals={onOpenApprovals} onPurchaseOrders={onOpenPayments} />;
}
