import { useEffect, useMemo, useState } from 'react';
import { LuActivity, LuBuilding2, LuChevronRight, LuCircleAlert, LuCircleCheck, LuCircleX, LuDownload, LuEye, LuFileText, LuPlus, LuShieldCheck, LuUserPlus, LuUsers } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ProcurementSuppliersSection } from './ProcurementSuppliersSection.tsx';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';
import { SupplierVerificationWorkspace } from './SupplierVerificationWorkspace.tsx';
import { SupplierPerformanceWorkspace } from './SupplierPerformanceWorkspace.tsx';
import { SupplierCategoriesSettings } from './SupplierCategoriesSettings.tsx';

type SupplierSection = 'Overview' | 'Supplier Directory' | 'Registration' | 'Verification & Approval' | 'Contracts' | 'Performance' | 'Categories & Settings';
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
  taxId?: string;
  contactPerson?: string;
  location?: string;
  documents?: unknown[];
};

const sections: SupplierSection[] = ['Overview', 'Supplier Directory', 'Registration', 'Verification & Approval', 'Contracts', 'Performance', 'Categories & Settings'];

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
  const api = useApiCollection<Supplier>('/api/frontend/suppliers/');
  const suppliers = api.records;
  const counts = useMemo(() => ({
    total: suppliers.length,
    active: suppliers.filter((supplier) => supplier.portalAccess === 'Active').length,
    suspended: suppliers.filter((supplier) => supplier.portalAccess === 'Suspended').length,
    inactive: suppliers.filter((supplier) => supplier.portalAccess === 'Inactive').length,
  }), [suppliers]);
  const latest = useMemo(() => [...suppliers].sort((left, right) => Number(right.id) - Number(left.id)).slice(0, 5), [suppliers]);
  const statusRows = [
    { label: 'Active', count: counts.active, tone: 'bg-emerald-500' },
    { label: 'Suspended', count: counts.suspended, tone: 'bg-amber-400' },
    { label: 'Inactive', count: counts.inactive, tone: 'bg-slate-400' },
  ];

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
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Supplier summary">
          <SummaryCard label="Total suppliers" value={api.loading ? '…' : counts.total} icon={<LuUsers size={18} />} tone="purple" />
          <SummaryCard label="Active suppliers" value={api.loading ? '…' : counts.active} icon={<LuCircleCheck size={18} />} tone="green" />
          <SummaryCard label="Suspended suppliers" value={api.loading ? '…' : counts.suspended} icon={<LuCircleAlert size={18} />} tone="amber" />
          <SummaryCard label="Inactive suppliers" value={api.loading ? '…' : counts.inactive} icon={<LuCircleX size={18} />} tone="rose" />
        </div>

        <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
          <section className="rounded-xl border border-line bg-panel p-4" aria-label="Supplier status breakdown">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="m-0 text-sm font-bold">Supplier status</h2>
                <p className="mb-0 mt-1 text-xs text-muted">Current portal access across registered suppliers.</p>
              </div>
              {!api.loading && <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold text-muted">{counts.total} total</span>}
            </div>
            {api.loading ? <div className="grid gap-4 py-1" aria-label="Loading supplier statuses">{statusRows.map((row) => <div key={row.label} className="grid gap-2"><div className="flex justify-between"><span className="h-3 w-20 animate-pulse rounded bg-surface" /><span className="h-3 w-8 animate-pulse rounded bg-surface" /></div><span className="h-2 rounded-full bg-surface" /></div>)}</div> : counts.total === 0 ? (
              <p className="mb-0 rounded-lg bg-surface px-4 py-6 text-center text-xs text-muted">Supplier status will appear here after the first supplier is registered.</p>
            ) : (
              <div className="grid gap-4">
                {statusRows.map((row) => {
                  const percentage = counts.total ? Math.round(row.count / counts.total * 100) : 0;
                  return (
                    <div key={row.label} className="grid gap-2">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-content">{row.label}</span>
                        <span className="tabular-nums text-muted"><strong className="text-content">{row.count}</strong> · {percentage}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label={`${row.label} suppliers`} aria-valuemin={0} aria-valuemax={counts.total} aria-valuenow={row.count}>
                        <div className={`h-full rounded-full ${row.tone}`} style={{ width: `${percentage}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-panel p-4" aria-label="Quick actions">
            <div className="mb-3 flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-lg bg-accent/10 text-accent"><LuActivity size={16} /></span>
              <div><h2 className="m-0 text-sm font-bold">Quick actions</h2><p className="mb-0 mt-0.5 text-[11px] text-muted">Common supplier tasks</p></div>
            </div>
            <div className="grid gap-2">
              <button type="button" onClick={registerSupplier} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface/40 px-3 py-3 text-left text-xs font-semibold text-content hover:bg-surface">
                <span className="flex items-center gap-2"><LuUserPlus size={15} className="text-accent" />Register a supplier</span><LuChevronRight size={15} className="text-muted" />
              </button>
              <button type="button" onClick={() => setSection('Supplier Directory')} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface/40 px-3 py-3 text-left text-xs font-semibold text-content hover:bg-surface">
                <span className="flex items-center gap-2"><LuBuilding2 size={15} className="text-accent" />Open supplier directory</span><LuChevronRight size={15} className="text-muted" />
              </button>
              <button type="button" onClick={() => setSection('Verification & Approval')} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface/40 px-3 py-3 text-left text-xs font-semibold text-content hover:bg-surface">
                <span className="flex items-center gap-2"><LuShieldCheck size={15} className="text-accent" />Review supplier status</span><LuChevronRight size={15} className="text-muted" />
              </button>
            </div>
            <p className="mb-0 mt-4 border-t border-line pt-3 text-[11px] leading-5 text-muted">Use the sections above to manage registrations, verification, contracts, and performance.</p>
          </section>
        </div>

        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel" aria-label="Recent suppliers">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div><h2 className="m-0 text-sm font-bold">Recent suppliers</h2><p className="mb-0 mt-1 text-[11px] text-muted">Latest supplier records, with portal status and contact details.</p></div>
            <button type="button" onClick={() => setSection('Supplier Directory')} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">View directory <LuChevronRight size={14} /></button>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-surface text-muted"><tr>
                {['Supplier', 'Category', 'Contact', 'Location', 'Portal status', ''].map((heading, index) => <th key={`${heading}-${index}`} className="px-3 py-2.5 font-semibold">{heading || <span className="sr-only">Actions</span>}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line">
                {api.loading ? Array.from({ length: 4 }, (_, index) => <tr key={`supplier-loading-${index}`} aria-hidden="true"><td className="px-3 py-3"><span className="block h-3 w-32 animate-pulse rounded bg-surface" /></td><td className="px-3 py-3"><span className="block h-3 w-20 animate-pulse rounded bg-surface" /></td><td className="px-3 py-3"><span className="block h-3 w-24 animate-pulse rounded bg-surface" /></td><td className="px-3 py-3"><span className="block h-3 w-20 animate-pulse rounded bg-surface" /></td><td className="px-3 py-3"><span className="block h-5 w-16 animate-pulse rounded-full bg-surface" /></td><td className="px-3 py-3" /></tr>) : latest.length ? latest.map((supplier) => {
                  const statusTone = supplier.portalAccess === 'Active' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : supplier.portalAccess === 'Suspended' ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-surface text-muted';
                  return (
                    <tr key={supplier.id} className="text-content">
                      <td className="px-3 py-3"><strong className="block font-semibold">{supplier.name}</strong><span className="mt-0.5 block text-[10px] text-muted">{supplier.code || `SUP-${String(supplier.id).padStart(4, '0')}`}</span></td>
                      <td className="px-3 py-3 text-muted">{supplier.category || 'Not categorized'}</td>
                      <td className="px-3 py-3 text-muted"><span className="block max-w-44 truncate" title={supplier.contact || ''}>{supplier.contact || '—'}</span></td>
                      <td className="px-3 py-3 text-muted"><span className="block max-w-36 truncate" title={supplier.location || ''}>{supplier.location || '—'}</span></td>
                      <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusTone}`}>{supplier.portalAccess || 'Unknown'}</span></td>
                      <td className="px-3 py-3 text-right"><button type="button" aria-label={`Open ${supplier.name} profile`} onClick={() => setSection('Supplier Directory')} className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-content"><LuEye size={15} /></button></td>
                    </tr>
                  );
                }) : <tr><td colSpan={6} className="px-4 py-10 text-center text-xs text-muted">No suppliers are registered yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[11px] text-muted"><span>Showing {latest.length ? 1 : 0}–{latest.length} of {suppliers.length} suppliers</span><button type="button" onClick={() => setSection('Supplier Directory')} className="font-semibold text-accent hover:underline">Open full directory</button></footer>
        </section>
      </>}

      {section === 'Supplier Directory' && <ProcurementSuppliersSection createRequest={createRequest}/>}
      {section === 'Registration' && <SupplierRegistrationWorkspace onSaved={() => window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/frontend/suppliers/' } }))}/>}
      {section === 'Verification & Approval' && <SupplierVerificationWorkspace suppliers={suppliers}/>}
      {section === 'Contracts' && <EmptyWorkspace title="Contracts" message="Contract records, renewal dates, and expiry alerts are not available ." action={() => setSection('Supplier Directory')}/>}
      {section === 'Performance' && <SupplierPerformanceWorkspace suppliers={suppliers}/>}
      {section === 'Categories & Settings' && <SupplierCategoriesSettings />}
    </section>
  );
}

function SummaryCard({ label, value, icon, tone }: { label: string; value: number | string; icon: React.ReactNode; tone: 'purple' | 'green' | 'amber' | 'rose' }) {
  const tones = { purple: 'border-violet-500/40 bg-violet-500/10 text-violet-500', green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500', amber: 'border-amber-500/40 bg-amber-500/10 text-amber-500', rose: 'border-rose-500/40 bg-rose-500/10 text-rose-500' };
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3"><span className={`grid size-10 shrink-0 place-items-center rounded-lg border ${tones[tone]}`}>{icon}</span><div className="min-w-0"><p className="m-0 truncate text-[9px] text-muted">{label}</p><strong className="block text-lg font-bold leading-tight text-content">{value}</strong></div></article>;
}
