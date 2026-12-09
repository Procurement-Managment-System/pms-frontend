import { InvoiceVerificationWorkspace } from '../components/finance/InvoiceVerificationWorkspace.tsx';
import { useEffect, useState } from 'react';
import {
  LuArrowRight,
  LuBadgeCheck,
  LuBookOpen,
  LuBuilding2,
  LuClock3,
  LuFileCheck2,
  LuLandmark,
  LuX,
  LuWorkflow,
} from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { mapCostCenter, type CostCenterApiRecord } from '../api/organisations/costCenters.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { budgetService } from '../api/budgets/BudgetService.ts';
import type { BudgetAllocationRecord, FinancialYearRecord } from '../api/budgets/budgetTypes.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { formatDate, formatMoney, todayInKampala } from '../lib/format/index.ts';
import { Dialog, Input, SearchInput, Select, Textarea, SearchableSelect } from '../design-system/ui/index.ts';

type CodingTab = 'Cost Centres' | 'Ledger Accounts' | 'Default Mappings' | 'Invoice Verification';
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
          onClick={() => { setActiveTab('Invoice Verification'); }}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-accent px-3.5 text-xs font-semibold text-white hover:brightness-95"
        >
          Go to Invoice Verification <LuArrowRight size={14} aria-hidden="true" />
        </button>
      )}
    >
      <nav aria-label="Financial coding sections" className="overflow-x-auto">
        <div className="grid min-w-[560px] grid-cols-4 gap-1">
          {tabs.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => { setActiveTab(label); }}
              aria-current={activeTab === label ? 'page' : undefined}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border-b-2 px-2.5 text-xs font-semibold transition-colors ${activeTab === label ? 'border-accent bg-accent text-white shadow-sm' : 'border-transparent text-muted hover:bg-surface hover:text-content'}`}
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
            <SearchableSelect aria-label="Filter by purchase category" className={selectClass} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option>All Categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</SearchableSelect>
            <SearchableSelect aria-label="Filter by campus" className={selectClass} value={campusFilter} onChange={(event) => setCampusFilter(event.target.value)}><option>All Campuses</option>{campuses.map((campus) => <option key={campus}>{campus}</option>)}</SearchableSelect>
            <SearchableSelect aria-label="Filter by department" className={selectClass} value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option>All Departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</SearchableSelect>
            <SearchableSelect aria-label="Filter by mapping status" className={selectClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All Statuses</option><option>Active</option><option>Inactive</option></SearchableSelect>
            <div className="min-w-0 min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search mappings…" aria-label="Search mappings" /></div>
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
                    <td className="px-3 py-2.5"><FinanceStatusBadge status={mapping.status}/></td>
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
              <div className="flex shrink-0 items-center gap-2"><FinanceStatusBadge status={selected.status}/><button type="button" aria-label="Close mapping details" onClick={() => setSelectedId(null)} className="rounded-lg p-2 text-muted transition hover:bg-table hover:text-content"><LuX size={17} /></button></div>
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
                <label className="grid gap-1.5 text-xs font-semibold text-muted sm:col-span-2">Description<Textarea readOnly rows={2} value={selected.description} /></label>
              </div>
              <div className="rounded-xl border border-line bg-surface/60 p-3.5">
                <h3 className="mb-2 mt-0 text-xs font-bold text-content">Record history</h3>
                <div className="grid gap-3 sm:grid-cols-3"><MappingField label="Created by" value={selected.createdBy} /><MappingField label="Created on" value={selected.createdOn} /><MappingField label="Last updated" value={selected.updatedOn} /></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><p className="m-0 text-[10px] text-muted">Preview only. These details have not been saved.</p><button type="button" onClick={() => setSelectedId(null)} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95">Done</button></div>
            </form>
          </section>
        </div>
      )}

    </div>
  );
}

function MappingField({ label, value }: { label: string; value: string }) {
  return <label className="grid gap-1.5 text-xs font-semibold text-muted">{label}<Input readOnly value={value} className="min-w-0" /></label>;
}

type ReferenceRow = { id: string; values: Record<string, string>; details: Array<{ label: string; value: string }>; budget?: CostCentreBudget };
type ReferenceFilter = { key: string; label: string; options: string[] };
type CostCentreBudget = { financialYear: string; allocated: number | null; committed: number | null; spent: number | null; available: number | null; utilization: number | null };
type CostCentreRow = ReferenceRow & { budget: CostCentreBudget };

const ledgerRows: ReferenceRow[] = [
  { id: '1500', values: { 'Account Code': '1500', 'Account Name': 'IT Equipment', 'Account Type': 'Asset', Description: 'Computer equipment and hardware.', Status: 'Active' }, details: [{ label: 'Account Code', value: '1500' }, { label: 'Account Name', value: 'IT Equipment' }, { label: 'Account Type', value: 'Asset' }, { label: 'Description', value: 'Computer equipment and hardware.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '12 Oct 2025' }, { label: 'Last Updated', value: '24 Oct 2025' }] },
  { id: '1510', values: { 'Account Code': '1510', 'Account Name': 'Furniture & Fittings', 'Account Type': 'Asset', Description: 'Furniture and fixtures used by the school.', Status: 'Active' }, details: [{ label: 'Account Code', value: '1510' }, { label: 'Account Name', value: 'Furniture & Fittings' }, { label: 'Account Type', value: 'Asset' }, { label: 'Description', value: 'Furniture and fixtures used by the school.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '11 Oct 2025' }, { label: 'Last Updated', value: '22 Oct 2025' }] },
  { id: '6100', values: { 'Account Code': '6100', 'Account Name': 'Office Supplies', 'Account Type': 'Expense', Description: 'Stationery and general office consumables.', Status: 'Active' }, details: [{ label: 'Account Code', value: '6100' }, { label: 'Account Name', value: 'Office Supplies' }, { label: 'Account Type', value: 'Expense' }, { label: 'Description', value: 'Stationery and general office consumables.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'Finance Officer' }, { label: 'Created On', value: '8 Oct 2025' }, { label: 'Last Updated', value: '18 Oct 2025' }] },
  { id: '6200', values: { 'Account Code': '6200', 'Account Name': 'Teaching Materials', 'Account Type': 'Expense', Description: 'Books and classroom teaching materials.', Status: 'Active' }, details: [{ label: 'Account Code', value: '6200' }, { label: 'Account Name', value: 'Teaching Materials' }, { label: 'Account Type', value: 'Expense' }, { label: 'Description', value: 'Books and classroom teaching materials.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'Finance Officer' }, { label: 'Created On', value: '4 Oct 2025' }, { label: 'Last Updated', value: '15 Oct 2025' }] },
  { id: '6300', values: { 'Account Code': '6300', 'Account Name': 'Cleaning Services', 'Account Type': 'Expense', Description: 'Cleaning and facilities service costs.', Status: 'Active' }, details: [{ label: 'Account Code', value: '6300' }, { label: 'Account Name', value: 'Cleaning Services' }, { label: 'Account Type', value: 'Expense' }, { label: 'Description', value: 'Cleaning and facilities service costs.' }, { label: 'Status', value: 'Active' }, { label: 'Created By', value: 'System Administrator' }, { label: 'Created On', value: '2 Oct 2025' }, { label: 'Last Updated', value: '13 Oct 2025' }] },
];

function CostCentresWorkspace() {
  const [centres, setCentres] = useState<CostCenterApiRecord[]>([]);
  const [allocationResult, setAllocationResult] = useState<{ yearId: string; records: BudgetAllocationRecord[] }>();
  const [years, setYears] = useState<FinancialYearRecord[]>([]);
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [selectedYearId, setSelectedYearId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [budgetErrorResult, setBudgetErrorResult] = useState<{ yearId: string; message: string }>();
  const [commitmentError, setCommitmentError] = useState('');
  const [yearsError, setYearsError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const allocations = allocationResult?.yearId === selectedYearId ? allocationResult.records : [];
  const budgetError = budgetErrorResult?.yearId === selectedYearId ? budgetErrorResult.message : '';

  useEffect(() => {
    const controller = new AbortController();
    void listRecords<CostCenterApiRecord>('/api/cost-centers/', controller.signal)
      .then((records) => {
        if (controller.signal.aborted) return;
        setCentres(records);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load cost centres.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    void budgetService.listFinancialYears(false, controller.signal)
      .then((records) => {
        if (controller.signal.aborted) return;
        setYears(records);
        const today = todayInKampala();
        const current = records.find((year) => !year.is_closed && year.start_date <= today && year.end_date >= today);
        setSelectedYearId((previous) => previous || String(current?.id ?? records[0]?.id ?? ''));
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setYearsError(reason instanceof Error ? reason.message : 'Financial years could not be loaded.');
      });
    void requisitionsApi.listAll(controller.signal, true)
      .then((records) => { if (!controller.signal.aborted) { setRequests(records); setRequestsLoaded(true); setCommitmentError(''); } })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setCommitmentError(reason instanceof Error ? reason.message : 'Commitment data could not be loaded.');
      });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (!selectedYearId) return;
    const controller = new AbortController();
    void budgetService.listAllocationsForFinancialYear(Number(selectedYearId), controller.signal)
      .then((records) => { if (!controller.signal.aborted) setAllocationResult({ yearId: selectedYearId, records }); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setBudgetErrorResult({ yearId: selectedYearId, message: reason instanceof Error ? reason.message : 'Budget allocations could not be loaded.' });
      });
    return () => controller.abort();
  }, [selectedYearId, reloadKey]);

  const year = years.find((item) => String(item.id) === selectedYearId);
  const selectedYear = year?.name ?? 'Financial year unavailable';
  const uniqueAllocations = Array.from(new Map(allocations.map((allocation) => [allocation.id, allocation])).values());
  const rowByCentre = new Map<string, CostCentreRow>();
  const numberOrNull = (value: string | number | null | undefined) => {
    if (value == null || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const reservedStatuses = new Set(['SUBMITTED', 'APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED']);
  const normalize = (value: string) => value.trim().toLocaleLowerCase();
  centres.forEach((record) => {
    const centre = mapCostCenter(record);
    const allocation = uniqueAllocations.find((item) => item.cost_center === Number(record.id));
    const allocated = allocation ? numberOrNull(allocation.amount) : null;
    const committedRecords = requests.filter((request) => {
      if (!reservedStatuses.has(request.status)) return false;
      if (request.department != null && request.department !== record.department_id) return false;
      const label = normalize(request.cost_centre ?? '');
      return label === normalize(record.code) || label === normalize(record.name);
    });
    const committed = commitmentError || !requestsLoaded ? null : committedRecords.reduce((total, request) => total + request.items.reduce((sum, item) => sum + (numberOrNull(item.unit_price) ?? 0) * item.quantity, 0), 0);
    const available = allocated != null && committed != null ? allocated - committed : null;
    const utilization = allocated != null && committed != null && allocated > 0 ? (committed / allocated) * 100 : allocated === 0 && committed === 0 ? 0 : null;
    const values = {
      'Cost Centre Code': centre.code,
      'Cost Centre Name': centre.name,
      Campus: centre.campus,
      Department: centre.departmentName,
      'Budget Holder': centre.ownerName || 'Unassigned',
      'Allocated Budget': allocated == null ? '—' : formatMoney(allocated),
      Status: centre.status,
    };
    const details = [
      ...Object.entries(values).filter(([label]) => label !== 'Allocated Budget').map(([label, value]) => ({ label, value })),
      { label: 'Created By', value: record.created_by_name || 'Not recorded' },
      { label: 'Created On', value: formatDate(record.created_at, { missing: 'Not recorded' }) },
      { label: 'Last Updated', value: formatDate(record.updated_at, { missing: 'Not recorded' }) },
      { label: 'Description', value: record.description || 'No description provided.' },
    ];
    rowByCentre.set(centre.id, {
      id: centre.id,
      values,
      details,
      budget: { financialYear: selectedYear, allocated, committed, spent: null, available, utilization },
    });
  });
  const rows = Array.from(rowByCentre.values());
  const optionsFor = (key: string) => Array.from(new Set(rows.map((row) => row.values[key]).filter(Boolean))).sort();
  const budgetNotice = yearsError || budgetError || commitmentError;
  return <ReferenceTableWorkspace title="Cost Centres" description="View cost centres and budget ownership used for financial coding." columns={['Cost Centre Code', 'Cost Centre Name', 'Campus', 'Department', 'Budget Holder', 'Allocated Budget', 'Status']} rows={rows} filters={[{ key: 'Campus', label: 'All Campuses', options: optionsFor('Campus') }, { key: 'Department', label: 'All Departments', options: optionsFor('Department') }, { key: 'Status', label: 'All Statuses', options: optionsFor('Status') }]} searchPlaceholder="Search cost centres…" loading={loading} error={error} notice={budgetNotice} onRetry={() => setReloadKey((key) => key + 1)} liveData years={years} selectedYearId={selectedYearId} onYearChange={setSelectedYearId} />;
}

function LedgerAccountsWorkspace() {
  return <ReferenceTableWorkspace title="Ledger Accounts" description="View account codes available for financial coding." columns={['Account Code', 'Account Name', 'Account Type', 'Description', 'Status']} rows={ledgerRows} filters={[{ key: 'Account Type', label: 'All Account Types', options: ['Asset', 'Expense', 'Liability', 'Revenue'] }, { key: 'Status', label: 'All Statuses', options: ['Active', 'Inactive'] }]} searchPlaceholder="Search ledger accounts…" />;
}

function ReferenceTableWorkspace({ title, description, columns, rows, filters, searchPlaceholder, loading = false, error = '', notice = '', onRetry, liveData = false, years = [], selectedYearId = '', onYearChange }: { title: string; description: string; columns: string[]; rows: ReferenceRow[]; filters: ReferenceFilter[]; searchPlaceholder: string; loading?: boolean; error?: string; notice?: string; onRetry?: () => void; liveData?: boolean; years?: FinancialYearRecord[]; selectedYearId?: string; onYearChange?: (value: string) => void }) {
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<ReferenceRow | null>(null);
  const filtered = rows.filter((row) => Object.values(row.values).join(' ').toLowerCase().includes(search.toLowerCase()) && filters.every((filter) => !filterValues[filter.key] || filterValues[filter.key] === filter.label || row.values[filter.key] === filterValues[filter.key]));

  return <div className="overflow-hidden rounded-xl border border-line bg-panel">
    <div className="border-b border-line px-4 py-3"><h2 className="m-0 text-base font-semibold text-content">{title}</h2><p className="mb-0 mt-1 text-xs text-muted">{description}</p></div>
    <div className="grid gap-2 border-b border-line bg-surface/50 p-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="min-w-0 min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder={searchPlaceholder} aria-label={searchPlaceholder} /></div>
      {filters.map((filter) => <Select key={filter.key} aria-label={filter.label} value={filterValues[filter.key] ?? filter.label} onChange={(event) => setFilterValues((current) => ({ ...current, [filter.key]: event.target.value }))} className="min-w-0"><option>{filter.label}</option>{filter.options.map((option) => <option key={option}>{option}</option>)}</Select>)}
      {onYearChange && <Select aria-label="Financial year" value={selectedYearId} onChange={(event) => onYearChange(event.target.value)} className="min-w-0"><option value="">Select financial year</option>{years.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_closed ? ' · Closed' : ''}</option>)}</Select>}
    </div>
    {error && <FinanceAlert tone="error"><span>{error}</span>{onRetry && <button type="button" onClick={onRetry} className="ml-3 rounded-md border border-current px-2.5 py-1.5 font-semibold">Retry</button>}</FinanceAlert>}
    {notice && <FinanceAlert tone="warning">incomplete budget : {notice}</FinanceAlert>}
    <div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left text-xs"><thead className="bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted"><tr>{[...columns, 'Action'].map((column) => <th key={column} className="px-3 py-2.5">{column}</th>)}</tr></thead><tbody className="divide-y divide-line">{filtered.map((row) => <tr key={row.id} className="text-content hover:bg-surface/60">{columns.map((column) => <td key={column} className="whitespace-nowrap px-3 py-2.5 text-muted">{column === 'Status' ? <ReferenceStatusBadge status={row.values[column]} /> : <span className={column === columns[0] ? 'font-semibold text-content' : ''}>{row.values[column]}</span>}</td>)}<td className="px-3 py-2.5"><button type="button" onClick={() => setSelected(row)} className="rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-content hover:bg-surface">View</button></td></tr>)}{!filtered.length && <tr><td colSpan={columns.length + 1} className="px-4 py-10 text-center text-xs text-muted">{loading ? 'Loading records…' : error ? 'Cost centres could not be loaded.' : 'No records match these filters.'}</td></tr>}</tbody></table></div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[10px] text-muted"><span>Showing {filtered.length} of {rows.length} {liveData ? 'records' : 'preview records'}</span><span>Finance Officer view · read only</span></div>
    {selected && <RecordDetailsModal title={title} record={selected} onClose={() => setSelected(null)} />}
  </div>;
}

function RecordDetailsModal({ title, record, onClose }: { title: string; record: ReferenceRow; onClose: () => void }) {
  const budget = record.budget;
  const utilizationWidth = budget?.utilization == null ? 0 : Math.min(100, Math.max(0, budget.utilization));
  const amount = (value: number | null | undefined) => value == null ? 'Not recorded' : formatMoney(value);
  return <Dialog open onClose={onClose} title={record.values[Object.keys(record.values)[1]] || record.id} description={<>Financial Coding / {title}</>} closeLabel="Close details" size="lg">
<div className="space-y-4 p-5">
    {budget && <section className="rounded-xl border border-line bg-surface/50 p-4" aria-labelledby="budget-allocation-details"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 id="budget-allocation-details" className="m-0 text-sm font-bold text-content">Budget Allocation Details</h3><p className="mb-0 mt-1 text-xs text-muted">Financial Year · {budget.financialYear}</p></div><div className="text-right"><span className="block text-[10px] font-semibold uppercase tracking-wide text-muted">Total Allocated Budget</span><strong className="mt-1 block text-xl font-bold text-content">{amount(budget.allocated)}</strong></div></div><div className="mt-4 grid gap-2 sm:grid-cols-3"><BudgetSummaryCard label="Committed Budget" value={amount(budget.committed)} /><BudgetSummaryCard label="Actual Expenditure" value={amount(budget.spent)} /><BudgetSummaryCard label="Available Budget" value={amount(budget.available)} /></div><div className="mt-4"><div className="mb-1.5 flex items-center justify-between text-xs"><span className="font-semibold text-content">Budget Utilisation</span><span className="text-muted">{budget.utilization == null ? 'Not available' : `${budget.utilization.toFixed(1)}%`}</span></div><div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${utilizationWidth}%` }} /></div><p className="mb-0 mt-1.5 text-[10px] text-muted">Outstanding committed budget ÷ allocated budget. Expenditure is shown separately.</p></div></section>}
    <section><h3 className="mb-3 mt-0 text-sm font-bold text-content">Cost Centre Information</h3><div className="grid gap-3 sm:grid-cols-2">{record.details.filter((field) => field.label !== 'Description').map((field) => <MappingField key={field.label} label={field.label} value={field.value} />)}</div><label className="mt-3 grid gap-1.5 text-xs font-semibold text-muted">Description<Textarea readOnly rows={2} value={record.details.find((field) => field.label === 'Description')?.value ?? ''} /></label></section><div className="flex items-center justify-between gap-3 border-t border-line pt-4"><p className="m-0 text-[10px] text-muted">Read-only · no changes are made</p><button type="button" onClick={onClose} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white">Close</button></div></div>
</Dialog>;
}

function BudgetSummaryCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-line bg-panel px-3 py-2.5"><span className="block text-[10px] font-medium text-muted">{label}</span><strong className="mt-1 block text-sm font-semibold text-content">{value}</strong></div>;
}

function ReferenceStatusBadge({ status }: { status: string }) {
  return <FinanceStatusBadge status={status}/>;
}
