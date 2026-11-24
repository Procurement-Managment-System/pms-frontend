import { LuRotateCcw } from 'react-icons/lu';
import { StoreReceivingWorkspace } from '../components/stores/StoreReceivingWorkspace.tsx';
import { StoresReportsWorkspace } from '../components/stores/StoresReportsWorkspace.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { EmptyState } from '../design-system/index.ts';
import type { Navigate } from '../types';
import '../styles/storeManagerOperations.css';

export function StoreManagerOperationsPage({ page }: { page: string; navigate: Navigate }) {
  if (page === 'Purchase Orders') return <StoreReceivingWorkspace />;
  const receipts = page === 'Goods Received Notes';
  const description = page === 'Reports & Analytics' ? 'Review stock consumption and receipts waiting to sync with Sage.' : page === 'Goods Return Notes' ? 'Review goods returned to suppliers.' : receipts ? 'Review goods received notes and verify receipt drafts.' : 'Find orders waiting for goods and record what arrived.';

  return (
    <DashboardPageLayout eyebrow="Stores" title={page} description={description} className="store-ops-page">
      {page === 'Goods Return Notes' ? (
        <section className="rounded-card border border-line bg-panel">
          <EmptyState headingLevel={2} icon={<LuRotateCcw />} title="No goods return notes yet" description="Supplier returns will appear here when the return workflow becomes available." />
        </section>
      ) : page === 'Reports & Analytics' ? (
        <StoresReportsWorkspace />
      ) : (
        <StoreReceivingWorkspace key={page} receipts={receipts} />
      )}
    </DashboardPageLayout>
  );
}
