import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';

export function PurchaseOrderTrackingPage({ navigate }: { navigate: Navigate }) {
  return (
    <DashboardPageLayout
      eyebrow="Procurement / Purchase Orders / Tracking"
      title="Purchase Order Tracking"
      description="Track each purchase order from issue through delivery."
      className="procurement-purchase-orders"
      controls={<button type="button" onClick={() => navigate('Purchase Orders')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Purchase Orders</button>}
    >
      <section className="rounded-xl border border-line bg-panel p-6" aria-live="polite">
        <h2 className="m-0 text-base font-semibold text-content">Purchase order tracking is unavailable</h2>
        <p className="mb-0 mt-2 max-w-2xl text-sm text-muted">
          The connected backend does not currently provide purchase order records or tracking data. No sample orders are shown.
        </p>
      </section>
    </DashboardPageLayout>
  );
}
