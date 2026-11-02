import { useMemo, useState } from 'react';
import { LuDownload, LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/finance-allocated-budget.css';

type Allocation = { campus: string; department: string; costCentre: string; allocated: number; committed: number; spent: number };
const previewRows: Allocation[] = [
  { campus: 'Greenhill Primary', department: 'Administration', costCentre: 'ADM-001', allocated: 500_000_000, committed: 210_000_000, spent: 160_000_000 },
  { campus: 'Greenhill Junior High', department: 'ICT', costCentre: 'ICT-002', allocated: 300_000_000, committed: 120_000_000, spent: 95_000_000 },
  { campus: 'Greenhill Secondary', department: 'Academic', costCentre: 'ACA-003', allocated: 1_200_000_000, committed: 650_000_000, spent: 480_000_000 },
  { campus: 'Head Office', department: 'Procurement', costCentre: 'PRC-001', allocated: 350_000_000, committed: 90_000_000, spent: 50_000_000 },
  { campus: 'Greenhill Primary', department: 'Facilities', costCentre: 'FAC-004', allocated: 420_000_000, committed: 150_000_000, spent: 120_000_000 },
  { campus: 'Greenhill Junior High', department: 'Student Services', costCentre: 'STU-005', allocated: 280_000_000, committed: 100_000_000, spent: 75_000_000 },
];
const currency = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;

export function FinanceAllocatedBudgetPage() {
  const [year, setYear] = useState('2025/2026');
  const [campus, setCampus] = useState('All Campuses');
  const [department, setDepartment] = useState('All Departments');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const rows = useMemo(() => previewRows.filter((row) =>
    (campus === 'All Campuses' || row.campus === campus) &&
    (department === 'All Departments' || row.department === department) &&
    (!search.trim() || `${row.campus} ${row.department} ${row.costCentre}`.toLowerCase().includes(search.trim().toLowerCase())),
  ), [campus, department, search]);
  const totals = rows.reduce((sum, row) => ({ allocated: sum.allocated + row.allocated, committed: sum.committed + row.committed, spent: sum.spent + row.spent }), { allocated: 0, committed: 0, spent: 0 });
  const available = totals.allocated - totals.committed - totals.spent;
  const campuses = Array.from(new Set(previewRows.map((row) => row.campus)));
  const departments = Array.from(new Set(previewRows.map((row) => row.department)));

  return <DashboardPageLayout eyebrow="Home / Finance / Allocated Budget" title="Allocated Budget" description="View approved budget allocations, commitments, spending and remaining balances across campuses and cost centres." controls={<button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content hover:bg-surface" onClick={() => setNotice('Budget report export is a preview action.') }><LuDownload size={14}/> Export</button>}>
    <p className="-mt-2 text-[10px] text-muted">Preview data · {year}</p>
    <section className="fab-metrics" aria-label="Allocated budget summary">
      <article className="fab-kpi fab-kpi--allocated"><span>Total Allocated</span><strong>{currency(totals.allocated)}</strong></article>
      <article className="fab-kpi fab-kpi--committed"><span>Total Committed</span><strong>{currency(totals.committed)}</strong></article>
      <article className="fab-kpi fab-kpi--spent"><span>Total Spent</span><strong>{currency(totals.spent)}</strong></article>
      <article className="fab-kpi fab-kpi--available"><span>Available Balance</span><strong>{currency(available)}</strong></article>
    </section>
    <section className="fab-table-panel" aria-label="Budget allocation records">
      <div className="fab-filters">
        <label>Academic Year<select value={year} onChange={(event) => setYear(event.target.value)}><option>2025/2026</option><option>2024/2025</option></select></label>
        <label>Campus<select value={campus} onChange={(event) => setCampus(event.target.value)}><option>All Campuses</option>{campuses.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}><option>All Departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="fab-search"><span>Search budget</span><div><LuSearch size={14}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Campus, department or cost centre..."/></div></label>
      </div>
      <div className="overflow-x-auto"><table className="fab-table"><thead><tr>{['No.', 'Campus', 'Department', 'Cost Centre', 'Allocated Budget (UGX)', 'Committed (UGX)', 'Spent (UGX)', 'Available (UGX)', 'Utilisation', 'Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{rows.map((row, index) => {
        const balance = row.allocated - row.committed - row.spent;
        const utilization = row.allocated ? Math.round(((row.committed + row.spent) / row.allocated) * 100) : 0;
        return <tr key={row.costCentre}><td>{index + 1}</td><td>{row.campus}</td><td>{row.department}</td><td>{row.costCentre}</td><td>{currency(row.allocated)}</td><td>{currency(row.committed)}</td><td>{currency(row.spent)}</td><td>{currency(balance)}</td><td><div className="fab-util"><span><i style={{ width: `${Math.min(utilization, 100)}%` }}/></span><b>{utilization}%</b></div></td><td><button type="button" aria-label={`View ${row.costCentre}`} onClick={() => setNotice(`${row.costCentre} allocation details are shown in this preview.`)}>•••</button></td></tr>;
      })}{!rows.length && <tr><td className="fab-empty" colSpan={10}>No budget allocations match these filters.</td></tr>}</tbody></table></div>
      <footer><span>Showing {rows.length} of {previewRows.length} records</span><span className="fab-preview-note">Local preview data · no API connection</span></footer>
    </section>
    {notice && <div className="fab-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
  </DashboardPageLayout>;
}
