import { useState } from 'react';
import {
  LuArrowRight,
  LuBadgeCheck,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuChevronRight,
  LuCircleAlert,
  LuClock3,
  LuFileCheck2,
  LuFileText,
  LuLandmark,
  LuPlus,
  LuSearch,
  LuX,
  LuWorkflow,
} from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

type CodingTab = 'Coding Rules' | 'Cost Centres' | 'Ledger Accounts' | 'Default Mappings' | 'Invoice Verification';
type InvoiceStatus = 'Pending' | 'Verified' | 'On Hold' | 'Rejected';
type Invoice = {
  number: string;
  supplier: string;
  purchaseOrder: string;
  date: string;
  amount: number;
  status: InvoiceStatus;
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
  { label: 'Coding Rules', icon: LuWorkflow },
  { label: 'Cost Centres', icon: LuBuilding2 },
  { label: 'Ledger Accounts', icon: LuLandmark },
  { label: 'Default Mappings', icon: LuBookOpen },
  { label: 'Invoice Verification', icon: LuFileCheck2 },
];

const invoices: Invoice[] = [
  { number: 'INV-2026-101', supplier: 'ABC Suppliers Ltd', purchaseOrder: 'PO-2026-055', date: '25 Oct 2026', amount: 12_500_000, status: 'Pending' },
  { number: 'INV-2026-100', supplier: 'SchoolTech Ltd', purchaseOrder: 'PO-2026-053', date: '24 Oct 2026', amount: 8_750_000, status: 'Verified' },
  { number: 'INV-2026-099', supplier: 'Edu Supplies Ltd', purchaseOrder: 'PO-2026-052', date: '22 Oct 2026', amount: 5_200_000, status: 'On Hold' },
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
const tabDescriptions: Record<CodingTab, string> = {
  'Coding Rules': 'Review the coding rules used to validate financial entries.',
  'Cost Centres': 'Review cost-centre references used during invoice processing.',
  'Ledger Accounts': 'Review ledger accounts available for financial coding.',
  'Default Mappings': 'Review default mappings applied during coding.',
  'Invoice Verification': 'Review invoice and purchase-order information before verification.',
};

export function FinanceFinancialCodingPage() {
  const [activeTab, setActiveTab] = useState<CodingTab>('Invoice Verification');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  function openInvoice(invoice: Invoice) {
    setSelectedInvoice(invoice);
    setActiveTab('Invoice Verification');
  }

  return (
    <DashboardPageLayout
      eyebrow="Finance / Financial Coding"
      title="Financial Coding"
      description="Manage cost centres, account codes and invoice verification for financial processing."
      className="finance-dashboard"
      controls={
        <button
          type="button"
          onClick={() => { setSelectedInvoice(null); setActiveTab('Invoice Verification'); }}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-accent px-3.5 text-xs font-semibold text-white hover:brightness-95"
        >
          Go to Invoice Verification <LuArrowRight size={14} aria-hidden="true" />
        </button>
      }
    >
      <nav aria-label="Financial coding sections" className="overflow-x-auto rounded-xl border border-line bg-panel p-1.5">
        <div className="grid min-w-[650px] grid-cols-5 gap-1">
          {tabs.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => { setActiveTab(label); setSelectedInvoice(null); }}
              aria-current={activeTab === label ? 'page' : undefined}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border-b-2 px-2.5 text-xs font-semibold transition-colors ${activeTab === label ? 'border-accent bg-accent/5 text-accent' : 'border-transparent text-muted hover:bg-surface hover:text-content'}`}
            >
              <Icon size={15} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </nav>

      {activeTab === 'Default Mappings' ? <DefaultMappingsWorkspace /> : <>
      <section aria-label="Invoice summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Pending Verification" count="28" amount="UGX 245,600,000" icon={<LuFileText size={18} />} />
        <MetricCard label="Verified Invoices" count="42" amount="UGX 480,350,000" icon={<LuBadgeCheck size={18} />} />
        <MetricCard label="On Hold" count="6" amount="UGX 72,300,000" icon={<LuClock3 size={18} />} />
        <MetricCard label="Rejected" count="4" amount="UGX 18,750,000" icon={<LuCircleAlert size={18} />} />
      </section>

      <section className="rounded-xl border border-line bg-panel p-4 sm:p-5" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold text-content">{activeTab}</h2>
            <p className="mb-0 mt-1 text-xs text-muted">{tabDescriptions[activeTab]}</p>
          </div>
          <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-medium text-muted">Frontend preview</span>
        </div>
        {selectedInvoice ? (
          <div className="grid gap-3 rounded-lg border border-line bg-surface/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Invoice number" value={selectedInvoice.number} />
            <Detail label="Supplier" value={selectedInvoice.supplier} />
            <Detail label="Purchase order" value={selectedInvoice.purchaseOrder} />
            <Detail label="Invoice date" value={selectedInvoice.date} />
            <Detail label="Amount" value={money.format(selectedInvoice.amount)} />
            <Detail label="Status" value={selectedInvoice.status} />
            <div className="flex items-center gap-2 text-xs text-muted sm:col-span-2"><LuCircleAlert size={15} />Verification actions will be connected when the finance API is ready.</div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-line bg-surface/60 p-3 text-xs text-muted">
            <LuFileCheck2 className="mt-0.5 shrink-0 text-accent" size={16} aria-hidden="true" />
            <p className="m-0">{activeTab === 'Invoice Verification' ? 'Select an invoice below to review its details.' : `${activeTab} is available here as a frontend section. Live records and editing are not connected yet.`}</p>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="recent-invoices-title">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <div>
            <h2 id="recent-invoices-title" className="m-0 text-base font-semibold text-content">Recent Invoices</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Invoices available for finance review</p>
          </div>
          <span className="text-xs text-muted">{invoices.length} invoices</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted">
              <tr>{['Invoice No.', 'Supplier', 'PO Reference', 'Invoice Date', 'Amount (UGX)', 'Status', 'Action'].map((heading) => <th key={heading} className={`px-4 py-2.5 ${heading === 'Amount (UGX)' ? 'text-right' : ''}`}>{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {invoices.map((invoice) => (
                <tr key={invoice.number} className="text-content hover:bg-surface/60">
                  <td className="whitespace-nowrap px-4 py-3"><button type="button" className="font-semibold text-accent underline-offset-2 hover:underline" onClick={() => openInvoice(invoice)}>{invoice.number}</button></td>
                  <td className="whitespace-nowrap px-4 py-3">{invoice.supplier}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{invoice.purchaseOrder}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{invoice.date}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium">{money.format(invoice.amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={invoice.status} /></td>
                  <td className="px-4 py-3"><button type="button" className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2.5 py-1.5 font-semibold text-content hover:bg-surface" onClick={() => openInvoice(invoice)}>View <LuChevronRight size={13} aria-hidden="true" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 border-t border-line px-4 py-2.5 text-[10px] text-muted sm:px-5">Example invoice records for layout preview. No backend requests or verification changes are made.</p>
      </section>
      </>}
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
  const [mappings, setMappings] = useState(initialMappings);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [campusFilter, setCampusFilter] = useState('All Campuses');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [addingMapping, setAddingMapping] = useState(false);
  const [draftCategory, setDraftCategory] = useState('');
  const [draftCampus, setDraftCampus] = useState('');
  const [draftDepartment, setDraftDepartment] = useState('');
  const [draftCostCentre, setDraftCostCentre] = useState('');
  const [draftLedger, setDraftLedger] = useState('');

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

  function createMapping(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const mapping: FinancialMapping = {
      id: Math.max(0, ...mappings.map((item) => item.id)) + 1,
      category: draftCategory,
      campus: draftCampus,
      department: draftDepartment,
      costCentre: draftCostCentre,
      ledgerAccount: draftLedger,
      status: 'Active',
      description: `Default mapping for ${draftCategory.toLowerCase()} purchases.`,
      validFor: 'Goods and services',
      createdBy: 'Finance Officer',
      createdOn: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()),
      updatedOn: 'Just now',
    };
    setMappings((current) => [mapping, ...current]);
    setSelectedId(mapping.id);
    setAddingMapping(false);
    setDraftCategory('');
    setDraftCampus('');
    setDraftDepartment('');
    setDraftCostCentre('');
    setDraftLedger('');
  }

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
            <div><h3 className="m-0 text-sm font-bold text-content">Configured Financial Mappings</h3><p className="mb-0 mt-1 text-xs text-muted">Assign default cost centres and ledger accounts by request context.</p></div>
            <button type="button" onClick={() => setAddingMapping(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:brightness-95"><LuPlus size={14} />Add Mapping</button>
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

      {addingMapping && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAddingMapping(false); }}>
          <form onSubmit={createMapping} className="w-full max-w-lg space-y-4 rounded-2xl border border-line bg-panel p-5 text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="add-mapping-title">
            <div className="flex items-start justify-between gap-3"><div><h3 id="add-mapping-title" className="m-0 text-lg font-bold">Add Financial Mapping</h3><p className="mb-0 mt-1 text-xs text-muted">Create a local preview mapping for a purchase category.</p></div><button type="button" onClick={() => setAddingMapping(false)} aria-label="Close add mapping form" className="rounded-md p-1.5 text-muted hover:bg-surface"><LuX size={16} /></button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-semibold text-muted">Purchase category<input required className="h-9 rounded-lg border border-line bg-panel px-2.5 text-xs font-normal text-content" value={draftCategory} onChange={(event) => setDraftCategory(event.target.value)} placeholder="e.g. Laboratory Supplies" /></label>
              <label className="grid gap-1 text-xs font-semibold text-muted">Campus<input required className="h-9 rounded-lg border border-line bg-panel px-2.5 text-xs font-normal text-content" value={draftCampus} onChange={(event) => setDraftCampus(event.target.value)} placeholder="Campus" /></label>
              <label className="grid gap-1 text-xs font-semibold text-muted">Department<input required className="h-9 rounded-lg border border-line bg-panel px-2.5 text-xs font-normal text-content" value={draftDepartment} onChange={(event) => setDraftDepartment(event.target.value)} placeholder="Department" /></label>
              <label className="grid gap-1 text-xs font-semibold text-muted">Cost centre<input required className="h-9 rounded-lg border border-line bg-panel px-2.5 text-xs font-normal text-content" value={draftCostCentre} onChange={(event) => setDraftCostCentre(event.target.value)} placeholder="Cost centre code" /></label>
              <label className="grid gap-1 text-xs font-semibold text-muted sm:col-span-2">Ledger account<input required className="h-9 rounded-lg border border-line bg-panel px-2.5 text-xs font-normal text-content" value={draftLedger} onChange={(event) => setDraftLedger(event.target.value)} placeholder="Code and account name" /></label>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setAddingMapping(false)} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Cancel</button><button type="submit" className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:brightness-95">Save Preview Mapping</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function MappingField({ label, value }: { label: string; value: string }) {
  return <label className="grid gap-1.5 text-xs font-semibold text-muted">{label}<input readOnly value={value} className="h-9 min-w-0 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-content outline-none" /></label>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p><p className="mb-0 mt-1 text-xs font-medium text-content">{value}</p></div>;
}

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const styles: Record<InvoiceStatus, string> = {
    Pending: 'bg-amber-50 text-amber-800',
    Verified: 'bg-emerald-50 text-emerald-800',
    'On Hold': 'bg-slate-100 text-slate-700',
    Rejected: 'bg-rose-50 text-rose-800',
  };
  const Icon = status === 'Verified' ? LuCheck : status === 'On Hold' ? LuClock3 : LuCircleAlert;
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${styles[status]}`}><Icon size={12} aria-hidden="true" />{status}</span>;
}
