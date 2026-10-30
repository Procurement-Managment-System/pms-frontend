import { useState } from 'react';
import {
  LuArrowRight,
  LuBadgeCheck,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuCircleAlert,
  LuClock3,
  LuDownload,
  LuFileCheck2,
  LuLandmark,
  LuSearch,
  LuX,
  LuWorkflow,
} from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

type CodingTab = 'Cost Centres' | 'Ledger Accounts' | 'Default Mappings' | 'Invoice Verification';
type InvoiceStatus = 'Pending' | 'Verified' | 'On Hold' | 'Rejected';
type Invoice = {
  number: string;
  supplier: string;
  purchaseOrder: string;
  date: string;
  amount: number;
  status: InvoiceStatus;
  deliveryStatus: 'Complete' | 'Partial';
};
type MappingStatus = 'Active' | 'Inactive';
type FinancialMapping = {
  id: number;
  category: string;
  campus: string;
  department: string;
  costCentre: string;
  ledgerAccount: string;
  status: MappingStatus;
  description: string;
  validFor: string;
  createdBy: string;
  createdOn: string;
  updatedOn: string;
};

const tabs: { label: CodingTab; icon: typeof LuWorkflow }[] = [
  { label: 'Cost Centres', icon: LuBuilding2 },
  { label: 'Ledger Accounts', icon: LuLandmark },
  { label: 'Default Mappings', icon: LuBookOpen },
  { label: 'Invoice Verification', icon: LuFileCheck2 },
];

const invoices: Invoice[] = [
  { number: 'INV-2026-101', supplier: 'ABC Suppliers Ltd', purchaseOrder: 'PO-2026-055', date: '25 Oct 2026', amount: 12_500_000, status: 'Pending', deliveryStatus: 'Complete' },
  { number: 'INV-2026-100', supplier: 'SchoolTech Ltd', purchaseOrder: 'PO-2026-053', date: '24 Oct 2026', amount: 8_750_000, status: 'Verified', deliveryStatus: 'Complete' },
  { number: 'INV-2026-099', supplier: 'Edu Supplies Ltd', purchaseOrder: 'PO-2026-052', date: '22 Oct 2026', amount: 5_200_000, status: 'On Hold', deliveryStatus: 'Partial' },
  { number: 'INV-2026-098', supplier: 'CleanPro Services', purchaseOrder: 'PO-2026-051', date: '20 Oct 2026', amount: 3_100_000, status: 'Rejected', deliveryStatus: 'Complete' },
  { number: 'INV-2026-097', supplier: 'PowerTech Ltd', purchaseOrder: 'PO-2026-050', date: '19 Oct 2026', amount: 18_600_000, status: 'Pending', deliveryStatus: 'Complete' },
];
const initialMappings: FinancialMapping[] = [
  { id: 1, category: 'IT Equipment', campus: 'Secondary', department: 'ICT', costCentre: 'CC-SEC-ICT', ledgerAccount: '1500 - IT Equipment', status: 'Active', description: 'Default mapping for IT equipment purchases.', validFor: 'Goods', createdBy: 'System Administrator', createdOn: '12 Oct 2025', updatedOn: '24 Oct 2025' },
  { id: 2, category: 'Educational Materials', campus: 'Primary', department: 'Academics', costCentre: 'CC-PRI-ACD', ledgerAccount: '6200 - Teaching Materials', status: 'Active', description: 'Maps classroom and teaching materials to the primary academics cost centre.', validFor: 'Goods', createdBy: 'Finance Officer', createdOn: '10 Oct 2025', updatedOn: '20 Oct 2025' },
  { id: 3, category: 'Office Supplies', campus: 'Head Office', department: 'Administration', costCentre: 'CC-HO-ADM', ledgerAccount: '6100 - Office Supplies', status: 'Active', description: 'Standard mapping for stationery and office consumables.', validFor: 'Goods', createdBy: 'Finance Officer', createdOn: '8 Oct 2025', updatedOn: '18 Oct 2025' },
  { id: 4, category: 'Cleaning Services', campus: 'Junior High', department: 'Facilities', costCentre: 'CC-JH-FAC', ledgerAccount: '6300 - Cleaning Services', status: 'Active', description: 'Facilities cleaning services for Junior High.', validFor: 'Services', createdBy: 'System Administrator', createdOn: '3 Oct 2025', updatedOn: '17 Oct 2025' },
  { id: 5, category: 'Consultancy Services', campus: 'Head Office', department: 'Finance', costCentre: 'CC-HO-FIN', ledgerAccount: '6400 - Consultancy', status: 'Active', description: 'Consultancy and professional service engagements.', validFor: 'Services', createdBy: 'Finance Officer', createdOn: '29 Sep 2025', updatedOn: '10 Oct 2025' },
  { id: 6, category: 'Furniture & Fittings', campus: 'Secondary', department: 'Administration', costCentre: 'CC-SEC-ADM', ledgerAccount: '1510 - Furniture', status: 'Inactive', description: 'Legacy furniture mapping retained for historical reference.', validFor: 'Goods', createdBy: 'System Administrator', createdOn: '20 Sep 2025', updatedOn: '2 Oct 2025' },
  { id: 7, category: 'Transport Services', campus: 'Primary', department: 'Operations', costCentre: 'CC-PRI-OPS', ledgerAccount: '6500 - Transport', status: 'Active', description: 'Transport services and delivery costs for Primary campus.', validFor: 'Services', createdBy: 'Finance Officer', createdOn: '18 Sep 2025', updatedOn: '1 Oct 2025' },
  { id: 8, category: 'ICT Services', campus: 'Head Office', department: 'ICT', costCentre: 'CC-HO-ICT', ledgerAccount: '6450 - IT Services', status: 'Active', description: 'IT support, subscription and maintenance services.', validFor: 'Services', createdBy: 'System Administrator', createdOn: '15 Sep 2025', updatedOn: '28 Sep 2025' },
];

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
export function FinanceFinancialCodingPage() {
  const [activeTab, setActiveTab] = useState<CodingTab>('Invoice Verification');

  return (
    <DashboardPageLayout
      eyebrow={activeTab === 'Invoice Verification' ? 'Finance / Financial Coding / Invoice Verification' : 'Finance / Financial Coding'}
      title={activeTab === 'Invoice Verification' ? 'Invoice Verification' : 'Financial Coding'}
      description={activeTab === 'Invoice Verification' ? 'Review invoices, supporting documents and delivery evidence.' : 'Manage cost centres, account codes and invoice verification for financial processing.'}
      className="finance-dashboard"
      controls={activeTab === 'Invoice Verification' ? undefined : (
        <button
          type="button"
          onClick={() => setActiveTab('Invoice Verification')}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-accent px-3.5 text-xs font-semibold text-white hover:brightness-95"
        >
          Go to Invoice Verification <LuArrowRight size={14} aria-hidden="true" />
        </button>
      )}
    >
      <nav aria-label="Financial coding sections" className="overflow-x-auto rounded-xl border border-line bg-panel p-1.5">
        <div className="grid min-w-[560px] grid-cols-4 gap-1">
          {tabs.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => setActiveTab(label)}
              aria-current={activeTab === label ? 'page' : undefined}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border-b-2 px-2.5 text-xs font-semibold transition-colors ${activeTab === label ? 'border-accent bg-accent/5 text-accent' : 'border-transparent text-muted hover:bg-surface hover:text-content'}`}
            >
              <Icon size={15} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </nav>

      {activeTab === 'Cost Centres' ? <CostCentresWorkspace />
        : activeTab === 'Ledger Accounts' ? <LedgerAccountsWorkspace />
          : activeTab === 'Default Mappings' ? <DefaultMappingsWorkspace />
            : <InvoiceVerificationWorkspace />}
    </DashboardPageLayout>
  );
}

function MetricCard({ label, count, amount, icon }: { label: string; count: string; amount: string; icon: React.ReactNode }) {
  return (
    <article className="executive-kpi rounded-xl border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="workspace-metric-label m-0 text-xs font-semibold text-muted">{label}</p><p className="workspace-metric-value mb-0 mt-2 text-2xl font-bold tracking-tight text-content">{count}</p></div>
        <span className="rounded-lg bg-surface p-2.5 text-accent">{icon}</span>
      </div>
      <p className="workspace-metric-note mb-0 mt-3 text-xs font-medium text-muted">{amount}</p>
    </article>
  );
}

function DefaultMappingsWorkspace() {
  const mappings = initialMappings;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [campusFilter, setCampusFilter] = useState('All Campuses');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');

  const categories = Array.from(new Set(mappings.map((mapping) => mapping.category)));
  const campuses = Array.from(new Set(mappings.map((mapping) => mapping.campus)));
  const departments = Array.from(new Set(mappings.map((mapping) => mapping.department)));
  const filtered = mappings.filter((mapping) => {
    const matchesSearch = `${mapping.category} ${mapping.campus} ${mapping.department} ${mapping.costCentre} ${mapping.ledgerAccount}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch
      && (statusFilter === 'All Statuses' || mapping.status === statusFilter)
      && (categoryFilter === 'All Categories' || mapping.category === categoryFilter)
      && (campusFilter === 'All Campuses' || mapping.campus === campusFilter)
      && (departmentFilter === 'All Departments' || mapping.department === departmentFilter);
  });
  const selected = filtered.find((mapping) => mapping.id === selectedId) ?? null;
  const activeCount = mappings.filter((mapping) => mapping.status === 'Active').length + 15;
  const inactiveCount = mappings.filter((mapping) => mapping.status === 'Inactive').length;
  const totalCount = mappings.length + 16;
  const additionalCategories = categories.filter((category) => !initialMappings.some((item) => item.category === category)).length;
  const categoryCount = 7 + additionalCategories;

  const selectClass = 'h-9 min-w-0 rounded-lg border border-line bg-panel px-2.5 text-xs text-content';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="m-0 text-xl font-bold tracking-tight text-content">Default Mappings</h2>
        <p className="mb-0 mt-1 text-sm text-muted">View how purchase categories, campuses and departments are mapped to financial codes.</p>
      </div>

      <section aria-label="Mapping summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Mappings" count={String(totalCount)} amount="All configured mappings" icon={<LuBookOpen size={18} />} />
        <MetricCard label="Active Mappings" count={String(activeCount)} amount="Currently in use" icon={<LuBadgeCheck size={18} />} />
        <MetricCard label="Inactive Mappings" count={String(inactiveCount)} amount="Not in use" icon={<LuClock3 size={18} />} />
        <MetricCard label="Purchase Categories" count={String(categoryCount)} amount="Mapped to financial codes" icon={<LuBuilding2 size={18} />} />
      </section>

      <section className="min-w-0" aria-label="Configured financial mappings">
        <div className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div><h3 className="m-0 text-sm font-bold text-content">Configured Financial Mappings</h3><p className="mb-0 mt-1 text-xs text-muted">Read-only mapping reference for finance review.</p></div>
          </div>

          <div className="grid gap-2 border-b border-line bg-surface/50 p-3 sm:grid-cols-2 xl:grid-cols-5">
            <select aria-label="Filter by purchase category" className={selectClass} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option>All Categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
            <select aria-label="Filter by campus" className={selectClass} value={campusFilter} onChange={(event) => setCampusFilter(event.target.value)}><option>All Campuses</option>{campuses.map((campus) => <option key={campus}>{campus}</option>)}</select>
            <select aria-label="Filter by department" className={selectClass} value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option>All Departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</select>
            <select aria-label="Filter by mapping status" className={selectClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All Statuses</option><option>Active</option><option>Inactive</option></select>
            <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14} /><input aria-label="Search mappings" className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" placeholder="Search mappings…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted"><tr>{['Purchase Category', 'Campus', 'Department', 'Cost Centre', 'Ledger Account', 'Status', 'Action'].map((heading) => <th key={heading} className="px-3 py-2.5">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {filtered.map((mapping) => (
                  <tr key={mapping.id} className={`text-content transition-colors hover:bg-surface/70 ${selectedId === mapping.id ? 'bg-accent/5' : ''}`}>
                    <td className="whitespace-nowrap px-3 py-2.5 font-medium">{mapping.category}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{mapping.campus}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{mapping.department}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{mapping.costCentre}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{mapping.ledgerAccount}</td>
                    <td className="px-3 py-2.5"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${mapping.status === 'Active' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{mapping.status}</span></td>
                    <td className="px-3 py-2.5"><button type="button" onClick={() => setSelectedId(mapping.id)} className="rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-content hover:bg-surface">View</button></td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-xs text-muted">No mappings match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[10px] text-muted"><span>Showing {filtered.length ? 1 : 0} to {filtered.length} of {totalCount} mappings · preview records</span><span>Page 1 of 3</span></div>
        </div>

      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedId(null); }}
        >
          <section className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-panel text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="mapping-details-title">
            <header className="flex items-start justify-between gap-4 border-b border-line bg-surface/70 px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><LuBookOpen size={19} /></span>
                <div className="min-w-0"><p className="m-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Financial Coding / Default Mappings</p><h2 id="mapping-details-title" className="mb-0 mt-1 truncate text-lg font-bold text-content">{selected.category}</h2><p className="mb-0 mt-1 text-xs text-muted">Mapping details and financial account assignment</p></div>
              </div>
              <div className="flex shrink-0 items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${selected.status === 'Active' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{selected.status}</span><button type="button" aria-label="Close mapping details" onClick={() => setSelectedId(null)} className="rounded-lg p-2 text-muted transition hover:bg-table hover:text-content"><LuX size={17} /></button></div>
            </header>

            <form className="space-y-5 px-5 py-5 sm:px-6" onSubmit={(event) => event.preventDefault()}>
              <div><h3 className="m-0 text-sm font-bold text-content">Mapping configuration</h3><p className="mb-0 mt-1 text-xs text-muted">These defaults are used to assign financial codes to matching purchases.</p></div>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <MappingField label="Purchase category" value={selected.category} />
                <MappingField label="Campus" value={selected.campus} />
                <MappingField label="Department" value={selected.department} />
                <MappingField label="Cost centre" value={selected.costCentre} />
                <MappingField label="Ledger account" value={selected.ledgerAccount} />
                <MappingField label="Valid for" value={selected.validFor} />
                <label className="grid gap-1.5 text-xs font-semibold text-muted sm:col-span-2">Description<textarea readOnly rows={2} value={selected.description} className="resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-xs font-normal leading-relaxed text-content outline-none" /></label>
              </div>
              <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                <h3 className="mb-2 mt-0 text-xs font-bold text-content">Record history</h3>
                <div className="grid gap-3 sm:grid-cols-3"><MappingField label="Created by" value={selected.createdBy} /><MappingField label="Created on" value={selected.createdOn} /><MappingField label="Last updated" value={selected.updatedOn} /></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><p className="m-0 text-[10px] text-muted">Preview record · details are not connected to the backend</p><button type="button" onClick={() => setSelectedId(null)} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95">Done</button></div>
            </form>
          </section>
        </div>
      )}

    </div>
  );
}

function MappingField({ label, value }: { label: string; value: string }) {
  return <label className="grid gap-1.5 text-xs font-semibold text-muted">{label}<input readOnly value={value} className="h-9 min-w-0 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-content outline-none" /></label>;
}

type ReferenceRow = { id: string; values: Record<string, string>; details: Array<{ label: string; value: string }> };
type ReferenceFilter = { key: string; label: string; options: string[] };

const costCentreRows: ReferenceRow[] = [
  { id: 'CC-PRI-ACD', values: { 'Cost Centre Code': 'CC-PRI-ACD', 'Cost Centre Name': 'Academics', Campus: 'Primary', Department: 'Academics', 'Budget Holder': 'Grace N.', Status: 'Active' }, details: [{ label: 'Cost Centre Code', value: 'CC-PRI-ACD' }, { label: 'Cost Centre Name', value: 'Academics' }, { label: 'Campus', value: 'Primary' }, { label: 'Department', value: 'Academics' }, { label: 'Budget Holder', value: 'Grace N.' }, { label: 'Description', value: 'Academic teaching and learning activities.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '12 Oct 2025' }, { label: 'Last Updated', value: '24 Oct 2025' }] },
  { id: 'CC-SEC-ICT', values: { 'Cost Centre Code': 'CC-SEC-ICT', 'Cost Centre Name': 'ICT Department', Campus: 'Secondary', Department: 'ICT', 'Budget Holder': 'Daniel K.', Status: 'Active' }, details: [{ label: 'Cost Centre Code', value: 'CC-SEC-ICT' }, { label: 'Cost Centre Name', value: 'ICT Department' }, { label: 'Campus', value: 'Secondary' }, { label: 'Department', value: 'ICT' }, { label: 'Budget Holder', value: 'Daniel K.' }, { label: 'Description', value: 'Technology operations and equipment.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '8 Oct 2025' }, { label: 'Last Updated', value: '21 Oct 2025' }] },
  { id: 'CC-JH-FAC', values: { 'Cost Centre Code': 'CC-JH-FAC', 'Cost Centre Name': 'Facilities', Campus: 'Junior High', Department: 'Facilities', 'Budget Holder': 'Peter O.', Status: 'Active' }, details: [{ label: 'Cost Centre Code', value: 'CC-JH-FAC' }, { label: 'Cost Centre Name', value: 'Facilities' }, { label: 'Campus', value: 'Junior High' }, { label: 'Department', value: 'Facilities' }, { label: 'Budget Holder', value: 'Peter O.' }, { label: 'Description', value: 'Campus facilities and maintenance services.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '4 Oct 2025' }, { label: 'Last Updated', value: '16 Oct 2025' }] },
  { id: 'CC-HO-ADM', values: { 'Cost Centre Code': 'CC-HO-ADM', 'Cost Centre Name': 'Administration', Campus: 'Head Office', Department: 'Administration', 'Budget Holder': 'Susan M.', Status: 'Active' }, details: [{ label: 'Cost Centre Code', value: 'CC-HO-ADM' }, { label: 'Cost Centre Name', value: 'Administration' }, { label: 'Campus', value: 'Head Office' }, { label: 'Department', value: 'Administration' }, { label: 'Budget Holder', value: 'Susan M.' }, { label: 'Description', value: 'Central administration and shared services.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '1 Oct 2025' }, { label: 'Last Updated', value: '12 Oct 2025' }] },
  { id: 'CC-HO-FIN', values: { 'Cost Centre Code': 'CC-HO-FIN', 'Cost Centre Name': 'Finance Office', Campus: 'Head Office', Department: 'Finance', 'Budget Holder': 'Susan M.', Status: 'Inactive' }, details: [{ label: 'Cost Centre Code', value: 'CC-HO-FIN' }, { label: 'Cost Centre Name', value: 'Finance Office' }, { label: 'Campus', value: 'Head Office' }, { label: 'Department', value: 'Finance' }, { label: 'Budget Holder', value: 'Susan M.' }, { label: 'Description', value: 'Finance operations and reporting.' }, { label: 'Status', value: 'Inactive' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '28 Sep 2025' }, { label: 'Last Updated', value: '10 Oct 2025' }] },
];

const ledgerRows: ReferenceRow[] = [
  { id: '1500', values: { 'Account Code': '1500', 'Account Name': 'IT Equipment', 'Account Type': 'Asset', Description: 'Computer equipment and hardware.', Status: 'Active' }, details: [{ label: 'Account Code', value: '1500' }, { label: 'Account Name', value: 'IT Equipment' }, { label: 'Account Type', value: 'Asset' }, { label: 'Description', value: 'Computer equipment and hardware.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '12 Oct 2025' }, { label: 'Last Updated', value: '24 Oct 2025' }] },
  { id: '1510', values: { 'Account Code': '1510', 'Account Name': 'Furniture & Fittings', 'Account Type': 'Asset', Description: 'Furniture and fixtures used by the school.', Status: 'Active' }, details: [{ label: 'Account Code', value: '1510' }, { label: 'Account Name', value: 'Furniture & Fittings' }, { label: 'Account Type', value: 'Asset' }, { label: 'Description', value: 'Furniture and fixtures used by the school.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '11 Oct 2025' }, { label: 'Last Updated', value: '22 Oct 2025' }] },
  { id: '6100', values: { 'Account Code': '6100', 'Account Name': 'Office Supplies', 'Account Type': 'Expense', Description: 'Stationery and general office consumables.', Status: 'Active' }, details: [{ label: 'Account Code', value: '6100' }, { label: 'Account Name', value: 'Office Supplies' }, { label: 'Account Type', value: 'Expense' }, { label: 'Description', value: 'Stationery and general office consumables.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'Finance Officer' }, { label: 'Created On', value: '8 Oct 2025' }, { label: 'Last Updated', value: '18 Oct 2025' }] },
  { id: '6200', values: { 'Account Code': '6200', 'Account Name': 'Teaching Materials', 'Account Type': 'Expense', Description: 'Books and classroom teaching materials.', Status: 'Active' }, details: [{ label: 'Account Code', value: '6200' }, { label: 'Account Name', value: 'Teaching Materials' }, { label: 'Account Type', value: 'Expense' }, { label: 'Description', value: 'Books and classroom teaching materials.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'Finance Officer' }, { label: 'Created On', value: '4 Oct 2025' }, { label: 'Last Updated', value: '15 Oct 2025' }] },
  { id: '6300', values: { 'Account Code': '6300', 'Account Name': 'Cleaning Services', 'Account Type': 'Expense', Description: 'Cleaning and facilities service costs.', Status: 'Active' }, details: [{ label: 'Account Code', value: '6300' }, { label: 'Account Name', value: 'Cleaning Services' }, { label: 'Account Type', value: 'Expense' }, { label: 'Description', value: 'Cleaning and facilities service costs.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '2 Oct 2025' }, { label: 'Last Updated', value: '13 Oct 2025' }] },
];

function CostCentresWorkspace() {
  return <ReferenceTableWorkspace title="Cost Centres" description="View cost centres and budget ownership used for financial coding." columns={['Cost Centre Code', 'Cost Centre Name', 'Campus', 'Department', 'Budget Holder', 'Status']} rows={costCentreRows} filters={[{ key: 'Campus', label: 'All Campuses', options: ['Primary', 'Secondary', 'Junior High', 'Head Office'] }, { key: 'Department', label: 'All Departments', options: ['Academics', 'ICT', 'Facilities', 'Administration', 'Finance'] }, { key: 'Status', label: 'All Statuses', options: ['Active', 'Inactive'] }]} searchPlaceholder="Search cost centres…" />;
}

function LedgerAccountsWorkspace() {
  return <ReferenceTableWorkspace title="Ledger Accounts" description="View account codes available for financial coding." columns={['Account Code', 'Account Name', 'Account Type', 'Description', 'Status']} rows={ledgerRows} filters={[{ key: 'Account Type', label: 'All Account Types', options: ['Asset', 'Expense', 'Liability', 'Revenue'] }, { key: 'Status', label: 'All Statuses', options: ['Active', 'Inactive'] }]} searchPlaceholder="Search ledger accounts…" />;
}

function ReferenceTableWorkspace({ title, description, columns, rows, filters, searchPlaceholder }: { title: string; description: string; columns: string[]; rows: ReferenceRow[]; filters: ReferenceFilter[]; searchPlaceholder: string }) {
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<ReferenceRow | null>(null);
  const filtered = rows.filter((row) => Object.values(row.values).join(' ').toLowerCase().includes(search.toLowerCase()) && filters.every((filter) => !filterValues[filter.key] || filterValues[filter.key] === filter.label || row.values[filter.key] === filterValues[filter.key]));

  return <div className="overflow-hidden rounded-xl border border-line bg-panel">
    <div className="border-b border-line px-4 py-3"><h2 className="m-0 text-base font-semibold text-content">{title}</h2><p className="mb-0 mt-1 text-xs text-muted">{description}</p></div>
    <div className="grid gap-2 border-b border-line bg-surface/50 p-3 sm:grid-cols-2 xl:grid-cols-4">
      <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14} /><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" aria-label={searchPlaceholder} placeholder={searchPlaceholder} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      {filters.map((filter) => <select key={filter.key} aria-label={filter.label} className="h-9 min-w-0 rounded-lg border border-line bg-panel px-2.5 text-xs text-content" value={filterValues[filter.key] ?? filter.label} onChange={(event) => setFilterValues((current) => ({ ...current, [filter.key]: event.target.value }))}><option>{filter.label}</option>{filter.options.map((option) => <option key={option}>{option}</option>)}</select>)}
    </div>
    <div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left text-xs"><thead className="bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted"><tr>{[...columns, 'Action'].map((column) => <th key={column} className="px-3 py-2.5">{column}</th>)}</tr></thead><tbody className="divide-y divide-line">{filtered.map((row) => <tr key={row.id} className="text-content hover:bg-surface/60">{columns.map((column) => <td key={column} className="whitespace-nowrap px-3 py-2.5 text-muted">{column === 'Status' ? <ReferenceStatusBadge status={row.values[column]} /> : <span className={column === columns[0] ? 'font-semibold text-content' : ''}>{row.values[column]}</span>}</td>)}<td className="px-3 py-2.5"><button type="button" onClick={() => setSelected(row)} className="rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-content hover:bg-surface">View</button></td></tr>)}{!filtered.length && <tr><td colSpan={columns.length + 1} className="px-4 py-10 text-center text-xs text-muted">No records match these filters.</td></tr>}</tbody></table></div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[10px] text-muted"><span>Showing {filtered.length} of {rows.length} preview records</span><span>Finance Officer view · read only</span></div>
    {selected && <RecordDetailsModal title={title} record={selected} onClose={() => setSelected(null)} />}
  </div>;
}

function RecordDetailsModal({ title, record, onClose }: { title: string; record: ReferenceRow; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-panel text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="reference-detail-heading"><header className="flex items-start justify-between gap-4 border-b border-line bg-surface/70 px-5 py-4"><div><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">Financial Coding / {title}</p><h2 id="reference-detail-heading" className="mb-0 mt-1 text-lg font-bold text-content">{record.values[Object.keys(record.values)[1]] || record.id}</h2></div><button type="button" aria-label="Close details" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-table hover:text-content"><LuX size={17} /></button></header><div className="space-y-4 p-5"><div className="grid gap-3 sm:grid-cols-2">{record.details.filter((field) => field.label !== 'Description').map((field) => <MappingField key={field.label} label={field.label} value={field.value} />)}</div><label className="grid gap-1.5 text-xs font-semibold text-muted">Description<textarea readOnly rows={2} value={record.details.find((field) => field.label === 'Description')?.value ?? ''} className="resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-xs font-normal leading-relaxed text-content" /></label><div className="flex items-center justify-between gap-3 border-t border-line pt-4"><p className="m-0 text-[10px] text-muted">Read-only preview · no changes are made</p><button type="button" onClick={onClose} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white">Close</button></div></div></section></div>;
}

function InvoiceVerificationWorkspace() {
  const [activeFilter, setActiveFilter] = useState<'All' | InvoiceStatus>('All');
  const [search, setSearch] = useState('');
  const [supplier, setSupplier] = useState('All Suppliers');
  const [status, setStatus] = useState('All Statuses');
  const [dateRange, setDateRange] = useState('Any Date');
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [exportNotice, setExportNotice] = useState(false);
  const suppliers = Array.from(new Set(invoices.map((invoice) => invoice.supplier)));
  const filtered = invoices.filter((invoice) => {
    const invoiceDate = new Date(invoice.date);
    const now = new Date();
    const age = now.getTime() - invoiceDate.getTime();
    const inDateRange = dateRange === 'Any Date'
      || (dateRange === 'Last 7 days' && age >= 0 && age <= 7 * 24 * 60 * 60 * 1000)
      || (dateRange === 'Last 30 days' && age >= 0 && age <= 30 * 24 * 60 * 60 * 1000)
      || (dateRange === 'This month' && invoiceDate.getMonth() === now.getMonth() && invoiceDate.getFullYear() === now.getFullYear());
    return `${invoice.number} ${invoice.supplier} ${invoice.purchaseOrder}`.toLowerCase().includes(search.toLowerCase())
      && (activeFilter === 'All' || invoice.status === activeFilter)
      && (supplier === 'All Suppliers' || invoice.supplier === supplier)
      && (status === 'All Statuses' || invoice.status === status)
      && inDateRange;
  });
  const counts: Record<'All' | InvoiceStatus, number> = { All: 58, Pending: 28, 'On Hold': 6, Verified: 20, Rejected: 4 };
  const filterTabs: Array<'All' | InvoiceStatus> = ['All', 'Pending', 'On Hold', 'Verified', 'Rejected'];
  const fieldClass = 'h-9 min-w-0 rounded-lg border border-line bg-panel px-2.5 text-xs text-content';

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="m-0 text-base font-semibold text-content">Invoices for Verification</h2><p className="mb-0 mt-1 text-xs text-muted">Review invoices, supporting documents and delivery evidence.</p></div><button type="button" onClick={() => setExportNotice(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:brightness-95"><LuDownload size={14} />Export</button></div>
    {exportNotice && <div role="status" className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">Invoice export is a frontend preview and is not connected yet.</div>}
    <section className="overflow-x-auto rounded-xl border border-line bg-panel p-1.5"><div className="flex min-w-[540px] gap-1" aria-label="Filter invoices by verification status">{filterTabs.map((tab) => <button key={tab} type="button" onClick={() => setActiveFilter(tab)} aria-pressed={activeFilter === tab} className={`rounded-lg border-b-2 px-4 py-2.5 text-xs font-semibold ${activeFilter === tab ? 'border-accent bg-accent/5 text-accent' : 'border-transparent text-muted hover:bg-surface hover:text-content'}`}>{tab} <span className="ml-1 opacity-75">({counts[tab]})</span></button>)}</div></section>
    <div className="grid gap-2 rounded-xl border border-line bg-panel p-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_1fr_1fr_1fr_auto]">
      <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-muted"><LuSearch size={14} /><input aria-label="Search invoices" className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" placeholder="Search by invoice no., supplier or PO…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <select aria-label="Filter by supplier" className={fieldClass} value={supplier} onChange={(event) => setSupplier(event.target.value)}><option>All Suppliers</option>{suppliers.map((item) => <option key={item}>{item}</option>)}</select>
      <select aria-label="Filter by status" className={fieldClass} value={status} onChange={(event) => setStatus(event.target.value)}><option>All Statuses</option>{filterTabs.slice(1).map((item) => <option key={item}>{item}</option>)}</select>
      <select aria-label="Filter by date range" className={fieldClass} value={dateRange} onChange={(event) => setDateRange(event.target.value)}><option>Any Date</option><option>Last 7 days</option><option>Last 30 days</option><option>This month</option></select>
      <button type="button" onClick={() => { setSearch(''); setSupplier('All Suppliers'); setStatus('All Statuses'); setDateRange('Any Date'); setActiveFilter('All'); setExportNotice(false); }} className="h-9 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content hover:bg-surface">Reset</button>
    </div>
    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Invoice verification list">
      <div className="overflow-x-auto"><table className="w-full min-w-[900px] border-collapse text-left text-xs"><thead className="bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted"><tr>{['Invoice No.', 'Supplier', 'PO Reference', 'Invoice Date', 'Amount (UGX)', 'Delivery Status', 'Verification Status', 'Action'].map((column) => <th key={column} className="px-3 py-3">{column}</th>)}</tr></thead><tbody className="divide-y divide-line">{filtered.map((invoice) => <tr key={invoice.number} className="text-content hover:bg-surface/60"><td className="whitespace-nowrap px-3 py-3"><button type="button" onClick={() => setSelected(invoice)} className="font-semibold text-accent underline-offset-2 hover:underline">{invoice.number}</button></td><td className="whitespace-nowrap px-3 py-3">{invoice.supplier}</td><td className="whitespace-nowrap px-3 py-3 text-muted">{invoice.purchaseOrder}</td><td className="whitespace-nowrap px-3 py-3 text-muted">{invoice.date}</td><td className="whitespace-nowrap px-3 py-3">{money.format(invoice.amount)}</td><td className="px-3 py-3"><DeliveryBadge status={invoice.deliveryStatus} /></td><td className="px-3 py-3"><StatusBadge status={invoice.status} /></td><td className="px-3 py-3"><button type="button" onClick={() => setSelected(invoice)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${invoice.status === 'Verified' ? 'border border-line bg-panel text-content hover:bg-surface' : 'bg-accent text-white hover:brightness-95'}`}>{invoice.status === 'Verified' ? 'View' : 'Review'}</button></td></tr>)}{!filtered.length && <tr><td colSpan={8} className="px-4 py-10 text-center text-xs text-muted">No invoices match these filters.</td></tr>}</tbody></table></div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[10px] text-muted"><span>Showing {filtered.length ? `1–${filtered.length}` : '0'} of 58 invoices · preview data</span><div className="flex items-center gap-2"><button type="button" disabled className="rounded border border-line px-2 py-1 opacity-50">‹</button><button type="button" className="rounded bg-accent px-2.5 py-1 font-semibold text-white">1</button><span>2&nbsp; 3&nbsp; 4&nbsp; 5&nbsp; …</span><button type="button" disabled className="rounded border border-line px-2 py-1 opacity-50">›</button><select aria-label="Rows per page" className="ml-1 rounded border border-line bg-panel px-2 py-1 text-[10px] text-content"><option>10 per page</option><option>25 per page</option></select></div></div>
    </section>
    <p className="m-0 text-[10px] text-muted">Invoice records shown for frontend review. Verification and export actions are not connected to backend services.</p>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-panel text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="invoice-review-title"><header className="flex items-start justify-between gap-4 border-b border-line bg-surface/70 px-5 py-4"><div><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">Invoice Verification</p><h2 id="invoice-review-title" className="mb-0 mt-1 text-lg font-bold">{selected.number}</h2></div><button type="button" onClick={() => setSelected(null)} aria-label="Close invoice details" className="rounded-lg p-2 text-muted hover:bg-table"><LuX size={17} /></button></header><div className="space-y-4 p-5"><div className="grid gap-3 sm:grid-cols-2">{[['Supplier', selected.supplier], ['PO Reference', selected.purchaseOrder], ['Invoice Date', selected.date], ['Invoice Amount', money.format(selected.amount)], ['Delivery Status', selected.deliveryStatus], ['Verification Status', selected.status]].map(([label, value]) => <Detail key={label} label={label} value={value} />)}</div><p className="m-0 rounded-lg border border-line bg-surface/60 p-3 text-xs text-muted">Supporting documents, delivery evidence, and verification actions will be connected in a later integration phase.</p><div className="flex justify-end border-t border-line pt-4"><button type="button" onClick={() => setSelected(null)} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white">Close</button></div></div></section></div>}
  </div>;
}

function DeliveryBadge({ status }: { status: Invoice['deliveryStatus'] }) {
  return <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${status === 'Complete' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'}`}>{status}</span>;
}

function ReferenceStatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${status === 'Active' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'}`}>{status}</span>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p><p className="mb-0 mt-1 text-xs font-medium text-content">{value}</p></div>;
}

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const styles: Record<InvoiceStatus, string> = {
    Pending: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
    Verified: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    'On Hold': 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200',
    Rejected: 'bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  };
  const Icon = status === 'Verified' ? LuCheck : status === 'On Hold' ? LuClock3 : LuCircleAlert;
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${styles[status]}`}><Icon size={12} aria-hidden="true" />{status}</span>;
}
