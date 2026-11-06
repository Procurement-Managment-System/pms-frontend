import { useEffect, useMemo, useState } from 'react';
import { LuActivity, LuBell, LuBuilding2, LuChevronRight, LuCircleCheck, LuCircleX, LuClock3, LuDownload, LuEye, LuFileText, LuPlus, LuShieldCheck, LuStar, LuUserPlus, LuUsers } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ProcurementSuppliersSection } from './ProcurementSuppliersSection.tsx';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';

type SupplierSection = 'Overview' | 'Supplier Directory' | 'Registration' | 'Verification & Approval' | 'Contracts' | 'Compliance' | 'Performance' | 'Categories & Settings';
type Supplier = {
  id: string;
  name: string;
  code?: string;
  category?: string;
  qualification?: string;
  portalAccess?: string;
  registration?: string | null;
  contact?: string;
  rating?: number | string | null;
  onTimeDelivery?: number | string | null;
};

const sections: SupplierSection[] = ['Overview', 'Supplier Directory', 'Registration', 'Verification & Approval', 'Contracts', 'Compliance', 'Performance', 'Categories & Settings'];

function exportSuppliers(records: Supplier[]) {
  const rows = [['Supplier code', 'Supplier name', 'Category', 'Registration', 'Contact', 'Status'], ...records.map((supplier) => [supplier.code || '', supplier.name, supplier.category || '', supplier.registration || '', supplier.contact || '', supplier.portalAccess || ''])];
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'greenhill-suppliers.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

function EmptyWorkspace({ title, message, action }: { title: string; message: string; action?: () => void }) {
  return <section className="grid min-h-56 place-items-center rounded-xl border border-line bg-panel p-6 text-center"><div className="max-w-lg"><span className="mx-auto grid size-11 place-items-center rounded-xl bg-accent/10 text-accent"><LuFileText size={20}/></span><h2 className="mb-0 mt-3 text-base font-bold text-content">{title}</h2><p className="mb-0 mt-2 text-xs leading-5 text-muted">{message}</p>{action && <button type="button" onClick={action} className="mt-4 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white">Open Supplier Directory</button>}</div></section>;
}

export function SupplierManagementWorkspace({ createRequest, onRegisterSupplier }: { createRequest: number; onRegisterSupplier: () => void }) {
  const [section, setSection] = useState<SupplierSection>('Overview');
  const [registerPending, setRegisterPending] = useState(false);
  const [recentView, setRecentView] = useState<'Recently Added' | 'Expiring Contracts' | 'Top Performing'>('Recently Added');
  const api = useApiCollection<Supplier>('/api/frontend/suppliers/');
  const suppliers = api.records;
  const counts = useMemo(() => ({
    total: suppliers.length,
    approved: suppliers.filter((supplier) => supplier.portalAccess === 'Active' && supplier.qualification !== 'Under review').length,
    pending: suppliers.filter((supplier) => supplier.qualification === 'Under review').length,
    inactive: suppliers.filter((supplier) => ['Suspended', 'Inactive'].includes(supplier.portalAccess || '')).length,
  }), [suppliers]);
  const latest = useMemo(() => [...suppliers].sort((left, right) => Number(right.id) - Number(left.id)).slice(0, 5), [suppliers]);
  const rated = suppliers.filter((supplier) => supplier.rating != null && Number.isFinite(Number(supplier.rating)));
  const averageRating = rated.length ? (rated.reduce((total, supplier) => total + Number(supplier.rating), 0) / rated.length).toFixed(1) : '—';
  const conic = counts.total ? `conic-gradient(#27c47d 0 ${counts.approved / counts.total * 100}%, #f5b735 ${counts.approved / counts.total * 100}% ${(counts.approved + counts.pending) / counts.total * 100}%, #f14c67 ${(counts.approved + counts.pending) / counts.total * 100}% 100%)` : 'conic-gradient(var(--line) 0 100%)';

  useEffect(() => {
    if (section === 'Supplier Directory' && registerPending) {
      onRegisterSupplier();
      setRegisterPending(false);
    }
  }, [section, registerPending, onRegisterSupplier]);

  function registerSupplier() {
    setRegisterPending(true);
    setSection('Supplier Directory');
  }

  return (
    <section className="grid min-w-0 gap-3 text-content" aria-label="Supplier management workspace">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="m-0 text-[10px] text-muted">Procurement　›　Supplier Management　›　{section}</p><h1 className="mb-0 mt-1 text-xl font-bold">Supplier Management</h1><p className="mb-0 mt-0.5 text-xs text-muted">Manage suppliers, registrations, contracts, compliance and performance.</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => exportSuppliers(suppliers)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content hover:bg-surface"><LuDownload size={14}/>Export</button><button type="button" onClick={registerSupplier} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:brightness-95"><LuPlus size={14}/>Register Supplier</button></div>
      </header>

      <nav className="flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1.5" aria-label="Supplier management sections" role="tablist">
        {sections.map((item) => <button key={item} type="button" role="tab" aria-selected={section === item} onClick={() => setSection(item)} className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-semibold transition-colors ${section === item ? 'bg-accent text-white' : 'text-muted hover:bg-surface hover:text-content'}`}>{item}</button>)}
      </nav>

      {api.error && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200" role="alert"><span>Supplier records could not be loaded: {api.error}</span><button type="button" onClick={api.reload} className="font-semibold underline">Try again</button></div>}

      {section === 'Overview' && <>
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Supplier summary">
          <SummaryCard label="Total Suppliers" value={api.loading ? '…' : counts.total} icon={<LuUsers size={18}/>} tone="purple" />
          <SummaryCard label="Approved Suppliers" value={api.loading ? '…' : counts.approved} icon={<LuCircleCheck size={18}/>} tone="green" />
          <SummaryCard label="Pending Review" value={api.loading ? '…' : counts.pending} icon={<LuClock3 size={18}/>} tone="amber" />
          <SummaryCard label="Suspended / Inactive" value={api.loading ? '…' : counts.inactive} icon={<LuCircleX size={18}/>} tone="rose" />
        </div>

        <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(220px,.72fr)]">
          <section className="rounded-xl border border-line bg-panel p-3" aria-label="Suppliers by status"><h2 className="mb-3 mt-0 text-xs font-bold">Suppliers by Status</h2><div className="flex flex-wrap items-center justify-center gap-4 sm:justify-around"><div className="relative grid size-28 shrink-0 place-items-center rounded-full" style={{ background: conic }}><div className="grid size-[74px] place-items-center rounded-full bg-panel text-center"><strong className="text-sm">{api.loading ? '…' : counts.total}</strong><span className="text-[8px] text-muted">Suppliers</span></div></div><ul className="m-0 grid list-none gap-2 p-0 text-[10px]">{[['Approved', counts.approved, 'bg-emerald-500'], ['Pending Review', counts.pending, 'bg-amber-400'], ['Suspended / Inactive', counts.inactive, 'bg-rose-500']].map(([label, count, color]) => <li key={String(label)} className="flex items-center gap-2"><i className={`size-2 rounded-full ${color}`}/><span className="text-muted">{label}</span><strong className="ml-auto text-content">{count} ({counts.total ? Math.round(Number(count) / counts.total * 100) : 0}%)</strong></li>)}</ul></div></section>

          <section className="rounded-xl border border-line bg-panel p-3" aria-label="Contract status"><h2 className="mb-3 mt-0 text-xs font-bold">Contract Status</h2><div className="grid gap-2.5">{['Active Contracts', 'Expiring (≤ 30 days)', 'Expiring (≤ 60 days)', 'Expired', 'No Contract'].map((item) => <div key={item} className="grid grid-cols-[minmax(0,1fr)_minmax(55px,1.2fr)_22px] items-center gap-2 text-[9px]"><span className="truncate text-muted">{item}</span><span className="h-1.5 rounded-full bg-surface"/><strong className="text-right text-muted">—</strong></div>)}</div><p className="mb-0 mt-3 text-[9px] text-muted">Contract records are not available from the connected supplier API.</p></section>

          <div className="grid content-start gap-3">
            <section className="rounded-xl border border-line bg-panel p-3" aria-label="Alerts and reminders"><div className="mb-2 flex items-center justify-between gap-2"><h2 className="m-0 flex items-center gap-1.5 text-xs font-bold"><LuBell size={13}/>Alerts &amp; Reminders</h2><button type="button" onClick={() => setSection('Verification & Approval')} className="text-[9px] font-semibold text-accent">View All</button></div>{[['Contracts expiring soon', 'Not connected'], ['Supplier applications awaiting review', api.loading ? '…' : String(counts.pending)]].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-2 border-t border-line py-2 text-[9px]"><span className="truncate text-muted">{label}</span><strong className="shrink-0 text-content">{value}</strong></div>)}</section>
            <section className="rounded-xl border border-line bg-panel p-3" aria-label="Quick actions"><h2 className="mb-2 mt-0 flex items-center gap-1.5 text-xs font-bold"><LuActivity size={13}/>Quick Actions</h2>{[['Invite Supplier', <LuUserPlus size={12}/>, 'Registration'], ['Review Applications', <LuShieldCheck size={12}/>, 'Verification & Approval'], ['Add / Renew Contract', <LuFileText size={12}/>, 'Contracts']].map(([label, icon, target]) => <button key={String(label)} type="button" onClick={() => setSection(target as SupplierSection)} className="mb-1.5 flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface/40 px-2.5 py-2 text-left text-[9px] font-semibold text-content hover:bg-surface"><span className="flex items-center gap-2">{icon}{label}</span><LuChevronRight size={12}/></button>)}</section>
            <section className="rounded-xl border border-line bg-panel p-3" aria-label="Supplier performance summary"><h2 className="mb-2 mt-0 text-xs font-bold">Supplier Performance (Average)</h2><div className="flex items-center gap-2"><LuStar size={16} className="fill-amber-400 text-amber-400"/><strong className="text-lg">{averageRating} / 5</strong></div><div className="mt-2 grid grid-cols-3 gap-1 text-center text-[8px]">{[['Delivery', '—'], ['Quality', '—'], ['Responsiveness', '—']].map(([label, value]) => <div key={label} className="rounded bg-surface px-1 py-2"><span className="block text-muted">{label}</span><strong>{value}</strong></div>)}</div>{!rated.length && <p className="mb-0 mt-2 text-[9px] text-muted">Performance scores are not returned by the API.</p>}</section>
          </div>
        </div>

        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel" aria-label="Recent suppliers">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5"><div className="flex items-center gap-2"><LuBuilding2 size={14} className="text-muted"/><h2 className="m-0 text-xs font-bold">Recent Suppliers</h2></div><div className="flex gap-3 overflow-x-auto">{(['Recently Added', 'Expiring Contracts', 'Top Performing'] as const).map((item) => <button key={item} type="button" onClick={() => setRecentView(item)} className={`whitespace-nowrap border-b-2 px-1 py-1.5 text-[9px] font-semibold ${recentView === item ? 'border-accent text-accent' : 'border-transparent text-muted'}`}>{item}</button>)}</div></header>
          {recentView === 'Recently Added' ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-[9px]"><thead className="bg-surface text-muted"><tr>{['Supplier Code', 'Supplier Name', 'Category', 'Rating', 'Contract Status', 'Compliance', 'Status', 'Actions'].map((heading) => <th key={heading} className="px-2.5 py-2 font-semibold">{heading}</th>)}</tr></thead><tbody className="divide-y divide-line">{latest.map((supplier) => <tr key={supplier.id} className="text-content"><td className="whitespace-nowrap px-2.5 py-2">{supplier.code || `SUP-${String(supplier.id).padStart(4, '0')}`}</td><td className="max-w-40 truncate px-2.5 py-2 font-medium" title={supplier.name}>{supplier.name}</td><td className="px-2.5 py-2"><span className="rounded-full bg-accent/10 px-2 py-1 text-[8px] text-accent">{supplier.category || 'Not categorized'}</span></td><td className="px-2.5 py-2">{supplier.rating == null ? '—' : `★ ${supplier.rating}`}</td><td className="px-2.5 py-2 text-muted">Not available</td><td className="px-2.5 py-2"><span className={`rounded-full px-2 py-1 text-[8px] ${supplier.qualification === 'Qualified' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-surface text-muted'}`}>{supplier.qualification || 'Not recorded'}</span></td><td className="px-2.5 py-2">{supplier.portalAccess || '—'}</td><td className="px-2.5 py-2"><button type="button" aria-label={`Open ${supplier.name} profile`} onClick={() => setSection('Supplier Directory')} className="rounded p-1 text-muted hover:bg-surface hover:text-content"><LuEye size={13}/></button></td></tr>)}{!latest.length && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted">{api.loading ? 'Loading suppliers…' : 'No suppliers are registered yet.'}</td></tr>}</tbody></table></div> : <p className="m-0 px-3 py-6 text-center text-[10px] text-muted">{recentView === 'Expiring Contracts' ? 'Contract expiry dates are not available from the connected supplier API.' : 'Supplier performance scores are not available from the connected supplier API.'}</p>}
          <footer className="flex items-center justify-between border-t border-line px-3 py-2 text-[9px] text-muted"><span>Showing {latest.length ? 1 : 0}–{latest.length} of {suppliers.length} suppliers</span><button type="button" onClick={() => setSection('Supplier Directory')} className="font-semibold text-accent">Open directory <LuChevronRight size={11} className="inline"/></button></footer>
        </section>
      </>}

      {section === 'Supplier Directory' && <ProcurementSuppliersSection createRequest={createRequest}/>}
      {section === 'Registration' && <SupplierRegistrationWorkspace onSaved={() => window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/frontend/suppliers/' } }))}/>}
      {section === 'Verification & Approval' && <EmptyWorkspace title="Verification & approval" message="The supplier API currently returns account status only. It does not provide application review decisions or qualification-document verification." action={() => setSection('Supplier Directory')}/>}
      {section === 'Contracts' && <EmptyWorkspace title="Contracts" message="Contract records, renewal dates, and expiry alerts are not available from the connected backend." action={() => setSection('Supplier Directory')}/>}
      {section === 'Compliance' && <EmptyWorkspace title="Supplier compliance" message="Compliance certificates and expiry statuses are not returned by the connected supplier API." action={() => setSection('Supplier Directory')}/>}
      {section === 'Performance' && <EmptyWorkspace title="Supplier performance" message="Delivery, quality, and responsiveness scores are not available from the connected backend." action={() => setSection('Supplier Directory')}/>}
      {section === 'Categories & Settings' && <EmptyWorkspace title="Categories & settings" message="Supplier categories and registry settings are not provided by the supplier API. Catalogue categories can be managed from the procurement configuration workspace." action={() => setSection('Supplier Directory')}/>}
    </section>
  );
}

function SummaryCard({ label, value, icon, tone }: { label: string; value: number | string; icon: React.ReactNode; tone: 'purple' | 'green' | 'amber' | 'rose' }) {
  const tones = { purple: 'border-violet-500/40 bg-violet-500/10 text-violet-500', green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500', amber: 'border-amber-500/40 bg-amber-500/10 text-amber-500', rose: 'border-rose-500/40 bg-rose-500/10 text-rose-500' };
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3"><span className={`grid size-10 shrink-0 place-items-center rounded-lg border ${tones[tone]}`}>{icon}</span><div className="min-w-0"><p className="m-0 truncate text-[9px] text-muted">{label}</p><strong className="block text-lg font-bold leading-tight text-content">{value}</strong></div></article>;
}
