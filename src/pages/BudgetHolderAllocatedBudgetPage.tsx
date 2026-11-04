import { useMemo, useState, type CSSProperties } from 'react';
import { LuDownload, LuSearch, LuWallet } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/budget-holder/allocated-budget.css';

type AllocationRow = { code: string; description: string; total: number; allocated: number };

const previewRows: AllocationRow[] = [
  { code: 'CC-1001', description: 'Academic Operations', total: 300_000_000, allocated: 250_000_000 },
  { code: 'CC-1002', description: 'Administration', total: 200_000_000, allocated: 111_000_000 },
  { code: 'CC-1003', description: 'ICT & Systems', total: 150_000_000, allocated: 70_000_000 },
  { code: 'CC-1004', description: 'Facilities & Maintenance', total: 200_000_000, allocated: 90_000_000 },
  { code: 'CC-1005', description: 'Co-curricular', total: 150_000_000, allocated: 70_000_000 },
];

const money = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;

export function BudgetHolderAllocatedBudgetPage() {
  const [year, setYear] = useState('FY 2025/2026');
  const [costCentre, setCostCentre] = useState('All Cost Centres');
  const [search, setSearch] = useState('');
  const rows = useMemo(() => previewRows.filter((row) =>
    (costCentre === 'All Cost Centres' || row.code === costCentre) &&
    `${row.code} ${row.description}`.toLowerCase().includes(search.trim().toLowerCase())), [costCentre, search]);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const allocated = rows.reduce((sum, row) => sum + row.allocated, 0);
  const share = total ? (allocated / total) * 100 : 0;

  function exportCsv() {
    const content = [['Cost Centre', 'Description', 'Total Budget (UGX)', 'Allocated (UGX)', '% Allocated'], ...rows.map((row) => [row.code, row.description, row.total, row.allocated, `${row.total ? Math.round(row.allocated / row.total * 100) : 0}%`])]
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'budget-holder-allocated-budget.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Budget / Allocated Budget" title="Allocated Budget" description="View budget amounts allocated to approved requests.">
    <div className="bha-controls"><label>Financial Year<select value={year} onChange={(event) => setYear(event.target.value)}><option>FY 2025/2026</option><option>FY 2026/2027</option></select></label><button type="button" onClick={exportCsv}><LuDownload size={14}/> Export</button></div>
    <section className="bha-summary" aria-label="Allocation summary">
      <article><span className="bha-icon"><LuWallet size={18}/></span><div><p>Allocated Budget</p><strong>{money(allocated)}</strong><small>Current filtered allocation</small></div></article>
      <article className="bha-share"><div><p>% of Total Budget</p><strong>{share.toFixed(1)}%</strong><small>Allocated against total budget</small></div><div className="bha-ring" style={{ '--share': `${Math.min(100, share)}%` } as CSSProperties}><span>{share.toFixed(0)}%</span></div></article>
    </section>
    <section className="bha-table-panel" aria-label="Cost centre allocations">
      <div className="bha-filters"><label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost center or request…"/></label><label className="sr-only" htmlFor="bha-cost-centre">Cost centre</label><select id="bha-cost-centre" value={costCentre} onChange={(event) => setCostCentre(event.target.value)}><option>All Cost Centres</option>{previewRows.map((row) => <option key={row.code} value={row.code}>{row.code} · {row.description}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="bha-table"><thead><tr><th>Cost Center</th><th>Description</th><th>Total Budget</th><th>Allocated</th><th>% Allocated</th></tr></thead><tbody>{rows.map((row) => {
        const percent = row.total ? Math.round(row.allocated / row.total * 100) : 0;
        return <tr key={row.code}><td className="bha-code">{row.code}</td><td>{row.description}</td><td>{money(row.total)}</td><td>{money(row.allocated)}</td><td><div className="bha-progress"><span><i style={{ width: `${Math.min(100, percent)}%` }}/></span><b>{percent}%</b></div></td></tr>;
      })}{!rows.length && <tr><td colSpan={5} className="bha-empty">No cost centres match this search.</td></tr>}</tbody></table></div>
      <footer>Showing {rows.length} cost centre{rows.length === 1 ? '' : 's'} <span>Preview data · {year}</span></footer>
    </section>
  </DashboardPageLayout>;
}
