import { useMemo, useState } from 'react';
import { LuCalendarDays, LuCircleCheck, LuCircleX, LuDownload, LuEllipsis, LuEye, LuFileText, LuPlus, LuSearch, LuTriangleAlert } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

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

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const date = (value: string) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
const statusTone = (status: ContractStatus) => status === 'Active' ? 'bg-emerald-500/15 text-emerald-500' : status === 'Expired' ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-500';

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

  return <DashboardPageLayout eyebrow="Home / Contracts" title="Contracts" description="Manage supplier contracts, track validity and renewals."
    controls={<button type="button" onClick={() => setNotice('Contract creation is not connected to the backend yet.')} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2.5 text-xs font-semibold text-white"><LuPlus size={14}/>New Contract</button>}>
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
    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Supplier contracts"><div className="overflow-x-auto"><table className="w-full min-w-[880px] border-collapse text-left text-xs"><thead className="bg-table text-muted"><tr>{['Contract ID', 'Supplier', 'PO Reference', 'Contract Value', 'Start Date', 'End Date', 'Status', 'Actions'].map((heading) => <th key={heading} className="px-3 py-3 text-[9px] font-semibold">{heading}</th>)}</tr></thead><tbody>
      {visible.map((contract) => <tr key={contract.id} className="border-t border-line text-content hover:bg-surface/60"><td className="px-3 py-3 font-semibold">{contract.id}</td><td className="px-3 py-3">{contract.supplier}</td><td className="px-3 py-3 text-muted">{contract.po}</td><td className="whitespace-nowrap px-3 py-3">{money.format(contract.value)}</td><td className="whitespace-nowrap px-3 py-3 text-muted">{date(contract.start)}</td><td className="whitespace-nowrap px-3 py-3 text-muted">{date(contract.end)}</td><td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${statusTone(contract.status)}`}>{contract.status === 'Expiring Soon' ? `Expiring (${contract.daysLeft} days)` : contract.status}</span></td><td className="px-3 py-3"><div className="flex items-center gap-1"><button type="button" onClick={() => setSelected(contract)} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[10px] font-semibold text-content"><LuEye size={12}/>View</button><div className="relative"><button type="button" aria-label={`More actions for ${contract.id}`} aria-haspopup="menu" aria-expanded={openMenuId === contract.id} onClick={() => setOpenMenuId((current) => current === contract.id ? '' : contract.id)} className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface"><LuEllipsis size={15}/></button>{openMenuId === contract.id && <div role="menu" className="absolute right-0 top-full z-20 mt-1 min-w-32 rounded-lg border border-line bg-panel p-1 shadow-lg"><button type="button" role="menuitem" onClick={() => { setNotice(`Renewal follow-up noted for ${contract.id}.`); setOpenMenuId(''); }} className="block w-full rounded px-3 py-2 text-left text-[11px] text-content hover:bg-surface">Renewal reminder</button></div>}</div></div></td></tr>)}
      {visible.length === 0 && <tr><td colSpan={8} className="px-3 py-10 text-center text-muted">No contracts match these filters.</td></tr>}
    </tbody></table></div><footer className="flex items-center justify-between border-t border-line px-3 py-3 text-[10px] text-muted"><span>Showing 1–{visible.length} of 28 contracts · Sample data</span><div className="flex items-center gap-2"><button type="button" disabled className="text-muted">‹</button><button type="button" className="rounded bg-violet-600 px-2 py-1 text-white">1</button><button type="button">2</button><button type="button">3</button><button type="button">›</button></div></footer></section>
    {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="presentation" onClick={() => setSelected(null)}><section role="dialog" aria-modal="true" aria-labelledby="contract-detail-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 shadow-xl"><div className="flex items-start justify-between"><div><p className="text-[10px] font-semibold uppercase text-muted">Contract detail</p><h2 id="contract-detail-title" className="mt-1 text-lg font-bold text-content">{selected.id}</h2></div><button type="button" onClick={() => setSelected(null)} className="rounded border border-line px-2 py-1 text-xs">Close</button></div><dl className="mt-4 grid grid-cols-2 gap-4 text-xs"><div><dt className="text-muted">Supplier</dt><dd className="mt-1 font-semibold text-content">{selected.supplier}</dd></div><div><dt className="text-muted">PO reference</dt><dd className="mt-1 font-semibold text-content">{selected.po}</dd></div><div><dt className="text-muted">Contract value</dt><dd className="mt-1 font-semibold text-content">{money.format(selected.value)}</dd></div><div><dt className="text-muted">Status</dt><dd className="mt-1 font-semibold text-content">{selected.status}</dd></div><div><dt className="text-muted">Start date</dt><dd className="mt-1 inline-flex items-center gap-1 font-semibold text-content"><LuCalendarDays size={12}/>{date(selected.start)}</dd></div><div><dt className="text-muted">End date</dt><dd className="mt-1 inline-flex items-center gap-1 font-semibold text-content"><LuCalendarDays size={12}/>{date(selected.end)}</dd></div></dl></section></div>}
  </DashboardPageLayout>;
}
