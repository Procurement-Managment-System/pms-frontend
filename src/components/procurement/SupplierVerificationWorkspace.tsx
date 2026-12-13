import { useMemo, useState } from 'react';
import { LuBuilding2, LuChevronLeft, LuEllipsisVertical, LuFileText, LuShieldCheck, LuStar } from 'react-icons/lu';
import { formatDate } from '../../lib/format/index.ts';
import { DataTable } from '../data/index.ts';
import { DetailItem, DetailList } from '../detail/index.ts';

export type VerificationSupplier = {
  id: string;
  createdAt?: string;
  name: string;
  code?: string;
  category?: string;
  qualification?: string;
  portalAccess?: string;
  registration?: string | null;
  taxId?: string;
  contact?: string;
  contactPerson?: string;
  phone?: string;
  location?: string;
  documents?: unknown[];
};

type ProfileTab = 'Overview' | 'Documents & Compliance' | 'Contracts' | 'Performance' | 'Procurement History' | 'Audit Trail';

export function SupplierVerificationWorkspace({ suppliers }: { suppliers: VerificationSupplier[] }) {
  const [selected, setSelected] = useState<VerificationSupplier | null>(null);
  const [filter, setFilter] = useState('All Applications');
  const [profileTab, setProfileTab] = useState<ProfileTab>('Overview');
  const visible = useMemo(() => suppliers.filter((supplier) => {
    if (filter === 'All Applications') return true;
    if (filter === 'Approved') return supplier.portalAccess === 'Active' && supplier.qualification !== 'Under review';
    if (filter === 'Rejected') return supplier.portalAccess === 'Rejected';
    return supplier.portalAccess === 'Pending';
  }).sort((left, right) => {
    const receivedDifference = Date.parse(right.createdAt ?? '') - Date.parse(left.createdAt ?? '');
    return (Number.isNaN(receivedDifference) ? 0 : receivedDifference) || Number(right.id) - Number(left.id);
  }), [suppliers, filter]);

  if (selected) {
    const profileTabs: ProfileTab[] = ['Overview', 'Documents & Compliance', 'Contracts', 'Performance', 'Procurement History', 'Audit Trail'];
    return <section className="grid min-w-0 gap-3">
      <button type="button" onClick={() => setSelected(null)} className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-accent"><LuChevronLeft size={15}/>Back to verification</button>
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3">
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent"><LuBuilding2 size={20}/></span><div className="min-w-0"><h2 className="m-0 truncate text-base font-bold text-content">{selected.name}</h2><p className="mb-0 mt-1 text-[10px] text-muted">{selected.code || `SUP-${String(selected.id).padStart(4, '0')}`} <span className="mx-1">·</span><span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-600 dark:text-amber-300">{selected.qualification === 'Under review' ? 'Pending Review' : selected.portalAccess || 'Not recorded'}</span></p></div></div>
        <div className="flex items-center gap-2"><button type="button" onClick={() => setProfileTab('Overview')} className="rounded-lg border border-line px-3 py-2 text-[10px] font-semibold text-content">Edit Profile</button><button type="button" aria-label="More supplier actions" className="grid size-8 place-items-center rounded-lg border border-line text-muted"><LuEllipsisVertical size={16}/></button></div>
      </header>
      <nav className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Supplier profile sections">{profileTabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={profileTab === tab} onClick={() => setProfileTab(tab)} className={`shrink-0 border-b-2 px-3 py-2.5 text-[10px] font-semibold ${profileTab === tab ? 'border-accent bg-accent text-white' : 'border-transparent text-muted hover:text-content'}`}>{tab}</button>)}</nav>
      {profileTab === 'Overview' ? <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-3 mt-0 flex items-center gap-2 text-xs font-bold text-content"><LuBuilding2 size={14}/>Supplier Information</h3><DetailList columns={2}>{[['Company Name', selected.name], ['Supplier Code', selected.code || `SUP-${String(selected.id).padStart(4, '0')}`], ['Registration No.', selected.registration || 'Not provided'], ['Tax Identification (TIN)', selected.taxId || 'Not provided'], ['Category', selected.category || 'Not recorded'], ['Email', selected.contact || 'Not provided'], ['Phone', selected.phone || 'Not provided'], ['Address', selected.location || 'Not provided']].map(([label, value]) => <DetailItem key={label} label={label} value={value} />)}</DetailList></section>
        <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-3 mt-0 text-xs font-bold text-content">Summary</h3><div className="grid gap-3 text-[10px]"><div className="flex items-center justify-between gap-2"><span className="text-muted">Contract Status</span><span className="rounded-full bg-surface px-2 py-1 text-muted">Not available</span></div><div className="flex items-center justify-between gap-2"><span className="text-muted">Contract End Date</span><span className="font-semibold text-content">Not available</span></div><div className="border-t border-line pt-3"><div className="mb-2 flex items-center justify-between"><span className="text-muted">Compliance</span><span className="rounded-full bg-surface px-2 py-1 text-muted"><LuShieldCheck className="mr-1 inline" size={12}/>Not recorded</span></div><div className="flex items-center justify-between"><span className="text-muted">Performance Rating</span><span className="flex items-center gap-1 font-bold text-content"><LuStar className="fill-amber-400 text-amber-400" size={13}/>Not rated</span></div></div></div></section>
      </div> : <section className="grid min-h-40 place-items-center rounded-xl border border-line bg-panel p-5 text-center"><span className="grid size-10 place-items-center rounded-lg bg-accent/10 text-accent"><LuFileText size={18}/></span><h3 className="mb-0 mt-3 text-sm font-bold text-content">{profileTab}</h3><p className="mb-0 mt-1 max-w-md text-xs text-muted">This information is not available yet.</p></section>}
    </section>;
  }

  const tabs = ['All Applications', 'Pending Review', 'Approved', 'Rejected'];
  return <section className="grid min-w-0 gap-3">
    <header><p className="m-0 text-[10px] text-muted"></p><h2 className="mb-0 mt-1 text-lg font-bold text-content">Verification &amp; Approval</h2><p className="mb-0 mt-0.5 text-xs text-muted">Review supplier applications and supporting documents.</p></header>
    <DataTable
      label="Supplier applications"
      minWidthClass="min-w-170"
      rows={visible}
      rowKey={(supplier) => supplier.id}
      toolbar={
        <>
          <nav
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Supplier verification status"
          >
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold transition-colors ${filter === tab ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-muted hover:bg-surface hover:text-content'}`}
              >
                {tab}
                {tab === 'Pending Review' &&
                  ` (${suppliers.filter((supplier) => supplier.portalAccess === 'Pending').length})`}
              </button>
            ))}
          </nav>
        </>
      }
      empty={{
        title: suppliers.length
          ? 'No supplier applications in this view.'
          : 'No suppliers yet. Register a supplier to get started.',
      }}
      columns={[
        {
          key: 'supplier',
          header: 'Supplier',
          cell: (supplier) => (
            <div className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface text-muted">
                <LuBuilding2 size={13} />
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-content">{supplier.name}</strong>
                <small className="text-muted">
                  {supplier.code || `SUP-${String(supplier.id).padStart(4, '0')}`}
                </small>
              </span>
            </div>
          ),
        },
        {
          key: 'category',
          header: 'Category',
          cell: (supplier) => (
            <span className="rounded-full bg-accent/10 px-2 py-1 text-[9px] text-accent">
              {supplier.category || 'Not recorded'}
            </span>
          ),
        },
        {
          key: 'submitted-on',
          header: 'Submitted On',
          className: 'text-muted',
          cell: (supplier) => formatDate(supplier.createdAt, { missing: 'Not available' }),
        },
        {
          key: 'documents',
          header: 'Documents',
          className: 'text-muted',
          cell: (supplier) =>
            supplier.documents?.length ? `${supplier.documents.length} files` : '—',
        },
        {
          key: 'status',
          header: 'Status',
          cell: (supplier) => (
            <span className="rounded-full bg-amber-500/15 px-2 py-1 text-[9px] font-semibold text-amber-600 dark:text-amber-300">
              {supplier.portalAccess === 'Pending'
                ? 'Pending'
                : supplier.portalAccess || 'Pending'}
            </span>
          ),
        },
        {
          key: 'actions',
          header: 'Actions',
          cell: (supplier) => (
            <button
              type="button"
              onClick={() => {
                setSelected(supplier);
                setProfileTab('Overview');
              }}
              className="rounded-lg bg-accent px-3 py-1.5 text-[9px] font-semibold text-white"
            >
              {supplier.qualification === 'Under review' ? 'Review' : 'View'}
            </button>
          ),
        },
      ]}
    />
  </section>;
}
