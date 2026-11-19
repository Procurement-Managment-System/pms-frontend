import { useMemo, useState } from 'react';
import { LuArrowLeft, LuBuilding2, LuCheck, LuChevronDown, LuCircleCheck, LuCircleX, LuClock3, LuDownload, LuEllipsis, LuExternalLink, LuFileText, LuMapPin, LuPackage, LuPhone, LuPlus, LuSearch, LuShieldCheck, LuTriangleAlert, LuUpload, LuUserRound } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { contractStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { DataTable } from '../components/data/index.ts';

type ContractStatus = 'Active' | 'Expiring Soon' | 'Expired';
type ContractFilter = 'All Contracts' | ContractStatus | 'By Supplier';
interface ContractRow {
  id: string;
  supplier: string;
  po: string;
  value: number;
  start: string;
  end: string;
  status: ContractStatus;
  daysLeft?: number;
}

const sampleContracts: ContractRow[] = [
  { id: 'CT-2026-001', supplier: 'TechCore Uganda Ltd', po: 'PO-2026-0231', value: 64000000, start: '2026-09-20', end: '2026-12-31', status: 'Active' },
  { id: 'CT-2025-011', supplier: 'Kampala Office Supplies', po: '—', value: 9000000, start: '2025-12-01', end: '2026-12-15', status: 'Expiring Soon', daysLeft: 45 },
  { id: 'CT-2025-009', supplier: 'TextZone Uganda Ltd', po: '—', value: 42000000, start: '2025-07-05', end: '2027-07-30', status: 'Active' },
  { id: 'CT-2024-019', supplier: 'Creative Print Solutions', po: '—', value: 16000000, start: '2024-12-01', end: '2025-11-30', status: 'Expired' },
  { id: 'CT-2026-005', supplier: 'Bright ICT Services', po: 'PO-2026-0198', value: 28500000, start: '2026-01-10', end: '2028-01-10', status: 'Active' },
];


const contractTabs = ['Overview', 'Items & Deliverables', 'Documents', 'Purchase Orders', 'Amendments', 'Activity History'] as const;

function ContractDetailsPage({ contract, onBack }: { contract: ContractRow; onBack: () => void }) {
  const [activeTab, setActiveTab] = useState<(typeof contractTabs)[number]>('Overview');
  const [notice, setNotice] = useState('');
  const items = [
    { description: 'Laptops (i5, 16GB, 512GB SSD)', quantity: 20, unit: 2800000, total: 56000000 },
    { description: 'Computer Accessories (Mouse, Keyboard, Bags)', quantity: 20, unit: 400000, total: 8000000 },
  ];
  const documents = ['Contract Agreement.pdf', 'Terms & Conditions.pdf', 'Signed Contract.pdf', 'Performance Clause.pdf'];

  return <DashboardPageLayout eyebrow={`Home / Contracts / ${contract.id}`} title="Contract Details" description="View contract information, terms, documents and related records."
    controls={<div className="flex flex-wrap gap-2"><button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-content"><LuArrowLeft size={13}/>Back to Contracts</button><button type="button" onClick={() => setNotice('Contract downloads are not available yet.')} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-[10px] font-semibold text-white"><LuDownload size={13}/>Download Contract<LuChevronDown size={12}/></button></div>}>
    {notice && <p role="status" className="rounded-lg bg-sky-500/10 p-2 text-[10px] text-sky-700 dark:text-sky-300">{notice}</p>}
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-3 py-2.5">
      <div><div className="flex items-center gap-2"><h2 className="m-0 text-base font-bold text-content">{contract.id}</h2><StatusBadge status={contractStatus(contract.status)} /></div><p className="mb-0 mt-1 text-[10px] text-muted">Supply of IT Equipment and Accessories</p></div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[9px]"><div><span className="block text-muted">Contract Period</span><strong className="text-content">{formatDate(contract.start)} – {formatDate(contract.end)}</strong></div><div><span className="block text-muted">Contract Value</span><strong className="text-content">{formatMoney(contract.value)}</strong></div><div><span className="block text-muted">Time Remaining</span><strong className="text-emerald-500">117 days</strong></div></div>
    </section>
    <nav className="flex gap-4 overflow-x-auto border-b border-line" role="tablist" aria-label="Contract detail sections">{contractTabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`flex shrink-0 items-center gap-1.5 border-b-2 px-1 py-2 text-[10px] font-semibold ${activeTab === tab ? 'border-amber-400 text-content' : 'border-transparent text-muted hover:text-content'}`}><LuFileText size={12}/>{tab}</button>)}</nav>
    {activeTab === 'Overview' ? <>
      <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr_1.05fr]">
        <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-2 mt-0 flex items-center gap-2 text-[11px] font-bold text-content"><LuFileText size={14} className="text-violet-400"/>Contract Information</h3><dl className="grid grid-cols-[86px_1fr] gap-y-1.5 text-[9px]"><dt className="text-muted">Contract ID</dt><dd className="m-0 text-content">{contract.id}</dd><dt className="text-muted">Contract Title</dt><dd className="m-0 text-content">Supply of IT Equipment and Accessories</dd><dt className="text-muted">Contract Type</dt><dd className="m-0 text-content">Goods Supply</dd><dt className="text-muted">PO Reference</dt><dd className="m-0 text-content">{contract.po}</dd><dt className="text-muted">Start Date</dt><dd className="m-0 text-content">{formatDate(contract.start)}</dd><dt className="text-muted">End Date</dt><dd className="m-0 text-content">{formatDate(contract.end)}</dd><dt className="text-muted">Status</dt><dd className="m-0"><StatusBadge status={contractStatus(contract.status)} /></dd></dl></section>
        <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-2 mt-0 flex items-center gap-2 text-[11px] font-bold text-content"><LuUserRound size={14} className="text-violet-400"/>Supplier Information</h3><div className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-lg bg-violet-500/15 text-violet-400"><LuBuilding2 size={18}/></span><div><strong className="text-[10px] text-content">{contract.supplier}</strong><p className="m-0 text-[9px] text-muted">Supplier ID: SUP-0148</p></div></div><div className="mt-2 space-y-1 text-[9px] text-muted"><p className="m-0 flex items-center gap-2"><LuPhone size={11}/>+256 414 567 890</p><p className="m-0 flex items-center gap-2"><LuMapPin size={11}/>Plot 12, Kampala Business Park, Kampala, Uganda</p></div><button type="button" onClick={() => setNotice('Supplier profile is not connected in this preview.')} className="mt-2 w-full rounded-md border border-violet-500/40 px-2 py-1.5 text-[9px] font-semibold text-content">View Supplier Profile <LuExternalLink size={10} className="ml-1 inline"/></button></section>
        <div className="space-y-3"><section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-2 mt-0 flex items-center gap-2 text-[11px] font-bold text-content"><LuShieldCheck size={14} className="text-violet-400"/>Contract Progress</h3><div className="space-y-2 text-[9px]"><div className="flex items-start justify-between gap-2"><span className="flex gap-2 text-emerald-500"><LuCheck size={13}/>Contract Awarded<br/><span className="text-muted">Contract signed and in effect.</span></span><span className="text-muted">20 Sep 2026</span></div><div className="flex items-start justify-between gap-2"><span className="flex gap-2 text-emerald-500"><LuCheck size={13}/>In Execution<br/><span className="text-muted">Supplier delivering as per terms.</span></span><span className="text-muted">22 Sep 2026</span></div><div className="flex items-start justify-between gap-2"><span className="flex gap-2 text-amber-500"><LuClock3 size={13}/>Near Expiry<br/><span className="text-muted">Follow up for renewal or closure.</span></span><span className="text-muted">{formatDate(contract.end)}</span></div></div></section>
        <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-2 mt-0 flex items-center gap-2 text-[11px] font-bold text-content"><LuFileText size={14}/>Contract Value Summary</h3><div className="grid grid-cols-3 gap-2 text-[9px]"><div className="rounded-md border border-violet-400/30 bg-violet-500/10 p-2"><span className="text-muted">Contract Value</span><strong className="mt-1 block text-content">{formatMoney(contract.value)}</strong></div><div className="rounded-md border border-emerald-400/30 bg-emerald-500/10 p-2"><span className="text-muted">Amount Used</span><strong className="mt-1 block text-content">UGX 32,000,000</strong></div><div className="rounded-md border border-sky-400/30 bg-sky-500/10 p-2"><span className="text-muted">Balance</span><strong className="mt-1 block text-content">UGX 32,000,000</strong></div></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full w-1/2 rounded-full bg-emerald-500"/></div><p className="mb-0 mt-1 text-right text-[9px] text-muted">50% utilised</p></section></div>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1.8fr_1fr]">
        <section className="overflow-hidden rounded-xl border border-line bg-panel"><h3 className="m-0 flex items-center gap-2 px-3 py-2.5 text-[11px] font-bold text-content"><LuPackage size={14}/>Contract Items</h3><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-[9px]"><thead className="bg-table text-muted"><tr>{['#','Description','Quantity','Unit Price (UGX)','Total (UGX)'].map((heading) => <th key={heading} className="px-2 py-2">{heading}</th>)}</tr></thead><tbody>{items.map((item,index) => <tr key={item.description} className="border-t border-line text-content"><td className="px-2 py-2">{index+1}</td><td className="px-2 py-2">{item.description}</td><td className="px-2 py-2">{item.quantity}</td><td className="px-2 py-2">{formatMoney(item.unit)}</td><td className="px-2 py-2">{formatMoney(item.total)}</td></tr>)}</tbody></table></div><div className="flex justify-between bg-violet-600/20 px-3 py-2 text-[9px] font-bold text-content"><span>Total Contract Value</span><span>{formatMoney(contract.value)}</span></div></section>
        <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-2 mt-0 flex items-center gap-2 text-[11px] font-bold text-content"><LuFileText size={14}/>Contract Terms</h3><dl className="grid grid-cols-[96px_1fr] gap-y-2 text-[9px]"><dt className="text-muted">Payment Terms</dt><dd className="m-0 text-content">30% advance, 70% on delivery</dd><dt className="text-muted">Delivery Terms</dt><dd className="m-0 text-content">Within agreed schedule</dd><dt className="text-muted">Warranty</dt><dd className="m-0 text-content">12 months</dd><dt className="text-muted">Renewal Option</dt><dd className="m-0 text-content">Yes (subject to performance review)</dd></dl></section>
      </div>
      <section className="rounded-xl border border-line bg-panel p-3"><div className="flex items-center justify-between"><h3 className="m-0 flex items-center gap-2 text-[11px] font-bold text-content"><LuFileText size={14}/>Contract Documents (4)</h3><button type="button" onClick={() => setNotice('Document uploads are not available here yet.')} className="rounded-md border border-line px-2 py-1 text-[9px] font-semibold text-content"><LuUpload size={11} className="mr-1 inline"/>Upload Document</button></div><div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{documents.map((document,index) => <article key={document} className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface/60 p-2"><div className="flex min-w-0 items-center gap-2"><span className="grid size-7 shrink-0 place-items-center rounded bg-rose-500/15 text-rose-400"><LuFileText size={14}/></span><div className="min-w-0"><p className="m-0 truncate text-[9px] font-semibold text-content">{document}</p><span className="text-[8px] text-muted">PDF · {['2.4 MB','512 KB','1.8 MB','620 KB'][index]}</span></div></div><button type="button" aria-label={`Download ${document}`} onClick={() => setNotice('Document downloads are not connected in this preview.')} className="text-muted hover:text-content"><LuDownload size={13}/></button></article>)}</div></section>
    </> : <section className="rounded-xl border border-line bg-panel p-4"><h3 className="m-0 text-sm font-bold text-content">{activeTab}</h3><p className="mb-0 mt-2 text-xs text-muted">{activeTab === 'Items & Deliverables' ? 'Contract items and delivery milestones are listed in the overview.' : activeTab === 'Documents' ? 'Four contract documents are attached to this sample contract.' : activeTab === 'Purchase Orders' ? `Related purchase order: ${contract.po}` : activeTab === 'Amendments' ? 'No amendments are recorded for this sample contract.' : 'Contract awarded and execution milestones are shown in the overview.'}</p></section>}
  </DashboardPageLayout>;
}

export function ProcurementContractsPage() {
  const [filter, setFilter] = useState<ContractFilter>('All Contracts');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [supplierFilter, setSupplierFilter] = useState('All');
  const [periodFilter, setPeriodFilter] = useState('All');
  const [selected, setSelected] = useState<ContractRow | null>(null);
  const [openMenuId, setOpenMenuId] = useState('');
  const [notice, setNotice] = useState('');

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sampleContracts.filter((contract) => {
      if (filter !== 'All Contracts' && filter !== 'By Supplier' && contract.status !== filter) return false;
      if (statusFilter !== 'All' && contract.status !== statusFilter) return false;
      if (supplierFilter !== 'All' && contract.supplier !== supplierFilter) return false;
      if (periodFilter === 'Ending this year' && new Date(contract.end).getFullYear() !== new Date().getFullYear()) return false;
      return !query || [contract.id, contract.supplier, contract.po].some((value) => value.toLowerCase().includes(query));
    }).sort((left, right) => filter === 'By Supplier' ? left.supplier.localeCompare(right.supplier) : 0);
  }, [filter, periodFilter, search, statusFilter, supplierFilter]);

  function exportContracts() {
    const rows = [['Contract ID', 'Supplier', 'PO Reference', 'Contract Value', 'Start Date', 'End Date', 'Status'], ...visible.map((contract) => [contract.id, contract.supplier, contract.po, String(contract.value), contract.start, contract.end, contract.status])];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'procurement-contracts.csv'; link.click(); URL.revokeObjectURL(link.href);
  }

  const tabs: ContractFilter[] = ['All Contracts', 'Active', 'Expiring Soon', 'Expired', 'By Supplier'];

  if (selected) return <ContractDetailsPage contract={selected} onBack={() => setSelected(null)} />;

  return <DashboardPageLayout eyebrow="Home / Contracts" title="Contracts" description="Manage supplier contracts, track validity and renewals."
    controls={<button type="button" onClick={() => setNotice('Creating contracts is not available here yet.')} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2.5 text-xs font-semibold text-white"><LuPlus size={14}/>New Contract</button>}>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[
        { label: 'Total Contracts', value: 28, note: 'All supplier contracts', icon: <LuFileText size={18}/>, tone: 'text-violet-400' },
        { label: 'Active Contracts', value: 18, note: 'Currently in effect', icon: <LuCircleCheck size={18}/>, tone: 'text-emerald-400' },
        { label: 'Expiring Soon', value: 6, note: 'Expire in ≤ 90 days', icon: <LuTriangleAlert size={18}/>, tone: 'text-amber-400' },
        { label: 'Expired Contracts', value: 4, note: 'Past end date', icon: <LuCircleX size={18}/>, tone: 'text-rose-400' },
      ].map((card) => <article key={card.label} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-3"><span className={`grid size-9 place-items-center rounded-lg bg-surface ${card.tone}`}>{card.icon}</span><div><div className="text-[10px] font-semibold text-muted">{card.label}</div><div className="text-2xl font-bold text-content">{card.value}</div><div className="text-[9px] text-muted">{card.note}</div></div></article>)}
    </div>
    {notice && <p role="status" className="rounded-lg bg-sky-500/10 p-3 text-xs text-sky-700 dark:text-sky-300">{notice}</p>}
    <nav className="flex gap-5 overflow-x-auto border-b border-line" role="tablist" aria-label="Filter contracts">
      {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={filter === tab} onClick={() => setFilter(tab)} className={`shrink-0 border-b-2 px-1 py-3 text-[11px] font-semibold ${filter === tab ? 'border-amber-400 text-content' : 'border-transparent text-muted hover:text-content'}`}>{tab}</button>)}
    </nav>
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-[200px] flex-1"><span className="sr-only">Search by contract ID, supplier or PO</span><LuSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by contract ID, supplier or PO…" className="h-10 w-full rounded-lg border border-line bg-panel pl-9 pr-3 text-xs text-content"/></label>
      <select aria-label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs text-content"><option>All</option><option>Active</option><option>Expiring Soon</option><option>Expired</option></select>
      <select aria-label="Supplier" value={supplierFilter} onChange={(event) => setSupplierFilter(event.target.value)} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs text-content"><option>All</option>{[...new Set(sampleContracts.map((item) => item.supplier))].map((supplier) => <option key={supplier}>{supplier}</option>)}</select>
      <select aria-label="Contract period" value={periodFilter} onChange={(event) => setPeriodFilter(event.target.value)} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs text-content"><option>All</option><option>Ending this year</option></select>
      <button type="button" onClick={exportContracts} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-content"><LuDownload size={14}/>Export</button>
      <button type="button" onClick={() => { setFilter('All Contracts'); setSearch(''); setStatusFilter('All'); setSupplierFilter('All'); setPeriodFilter('All'); }} className="h-10 rounded-lg border border-line px-3 text-xs font-semibold text-content">Reset</button>
    </div>
    
      <DataTable
        label="Supplier contracts"
        minWidthClass="min-w-220"
        rows={visible}
        rowKey={(contract) => contract.id}
        empty={{
          title: 'No contracts match these filters',
          description: 'Clear the filters to see all contracts.',
        }}
        summary={`Showing ${visible.length} of ${sampleContracts.length} contracts · Sample data`}
        columns={[
          {
            key: 'id',
            header: 'Contract ID',
            className: 'font-semibold',
            cell: (contract) => contract.id,
          },
          { key: 'supplier', header: 'Supplier', cell: (contract) => contract.supplier },
          {
            key: 'po',
            header: 'PO Reference',
            className: 'text-muted',
            cell: (contract) => contract.po,
          },
          {
            key: 'value',
            header: 'Contract Value',
            align: 'end',
            className: 'whitespace-nowrap',
            cell: (contract) => formatMoney(contract.value),
          },
          {
            key: 'start',
            header: 'Start Date',
            className: 'whitespace-nowrap text-muted',
            cell: (contract) => formatDate(contract.start),
          },
          {
            key: 'end',
            header: 'End Date',
            className: 'whitespace-nowrap text-muted',
            cell: (contract) => formatDate(contract.end),
          },
          {
            key: 'status',
            header: 'Status',
            cell: (contract) => (
              <StatusBadge
                status={
                  contract.status === 'Expiring Soon'
                    ? {
                        ...contractStatus(contract.status),
                        label: `Expiring (${contract.daysLeft} days)`,
                      }
                    : contractStatus(contract.status)
                }
              />
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            cell: (contract) => (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelected(contract)}
                  className="rounded-md border border-line px-2 py-1 text-xs font-semibold text-content"
                >
                  View
                </button>
                <div className="relative">
                  <button
                    type="button"
                    aria-label={`More actions for ${contract.id}`}
                    aria-haspopup="menu"
                    aria-expanded={openMenuId === contract.id}
                    onClick={() =>
                      setOpenMenuId((current) => (current === contract.id ? '' : contract.id))
                    }
                    className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface"
                  >
                    <LuEllipsis size={15} />
                  </button>
                  {openMenuId === contract.id && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full z-20 mt-1 min-w-32 rounded-lg border border-line bg-panel p-1 shadow-lg"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setNotice(`Renewal follow-up noted for ${contract.id}.`);
                          setOpenMenuId('');
                        }}
                        className="block w-full rounded px-3 py-2 text-left text-[11px] text-content hover:bg-surface"
                      >
                        Renewal reminder
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
        ]}
      />

  </DashboardPageLayout>;
}
