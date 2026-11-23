import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

export function ProcurementContractsPage() {
  return <DashboardPageLayout eyebrow="Procurement / Contracts" title="Contracts" description="View contract availability.">
    <section className="rounded-xl border border-line bg-panel p-4">
      <p className="m-0 text-sm text-muted">Contracts are unavailable in this workspace. Contact your Contract Officer for details.</p>
    </section>
  </DashboardPageLayout>;
}
