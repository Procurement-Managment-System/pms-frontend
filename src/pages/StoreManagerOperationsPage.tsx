import { StoreReceivingWorkspace } from '../components/stores/StoreReceivingWorkspace.tsx';
import { StoresReportsWorkspace } from '../components/stores/StoresReportsWorkspace.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import '../styles/storeManagerOperations.css';

export function StoreManagerOperationsPage({ page }: { page: string; navigate: Navigate }) {
  if (page === 'Purchase Orders') return <StoreReceivingWorkspace />;
  const receipts = page === 'Goods Received Notes';
  const description = page === 'Reports & Analytics'
    ? 'Review stock consumption and receipts waiting to sync with Sage.'
    : page === 'Goods Return Notes'
      ? 'Review goods returned to suppliers.'
      : receipts ? 'Review goods received notes and verify receipt drafts.'
        : 'Find orders waiting for goods and record what arrived.';

  return <DashboardPageLayout eyebrow="Stores" title={page} description={description} className="store-ops-page">
    {page === 'Goods Return Notes'
      ? <section className="rounded-lg border border-line bg-panel p-4"><p>Goods return notes are not available yet.</p></section>
      : page === 'Reports & Analytics' ? <StoresReportsWorkspace />
        : <StoreReceivingWorkspace key={page} receipts={receipts} />}
  </DashboardPageLayout>;
}
