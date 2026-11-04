import { useMemo, useState, type CSSProperties } from 'react';
import { LuDownload, LuSearch, LuWallet } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/budget-holder/allocated-budget.css';

type CommitmentRow = { code: string; description: string; amount: number; purchaseOrders: number; commitments: string };
const previewRows: CommitmentRow[] = [
  { code: 'CC-1001', description: 'Academic Operations', amount: 70_000_000, purchaseOrders: 5, commitments: 'Stationery, Teaching Aids' },
  { code: 'CC-1002', description: 'Administration', amount: 30_000_000, purchaseOrders: 3, commitments: 'Office Equipment' },
  { code: 'CC-1003', description: 'ICT & Systems', amount: 25_000_000, purchaseOrders: 2, commitments: 'ICT Consumables' },
  { code: 'CC-1004', description: 'Facilities & Maintenance', amount: 30_000_000, purchaseOrders: 4, commitments: 'Maintenance Supplies' },
  { code: 'CC-1005', description: 'Co-curricular', amount: 25_000_000, purchaseOrders: 2, commitments: 'Sports & Co-curricular Items' },
];
const money = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;

export function BudgetHolderCommittedBudgetPage() {
  const [year, setYear] = useState('FY 2025/2026');
  const [costCentre, setCostCentre] = useState('All Cost Centres');
  const [search, setSearch] = useState('');
  const rows = useMemo(() => previewRows.filter((row) =>
    (costCentre === 'All Cost Centres' || row.code === costCentre) &&
    `${row.code} ${row.description} ${row.commitments}`.toLowerCase().includes(search.trim().toLowerCase())), [costCentre, search]);
  const committed = rows.reduce((sum, row) => sum + row.amount, 0);
  const percent = committed / 1_200_000_000 * 100;

  function exportCsv() {
    const content = [['Cost Centre', 'Description', 'Committed Amount (UGX)', 'No. of POs', 'Key Commitments'], ...rows.map((row) => [row.code, row.description, row.amount, row.purchaseOrders, row.commitments])]
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'budget-holder-committed-budget.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Budget / Committed Budget" title="Committed Budget" description="View budget amounts reserved for issued purchase orders and ongoing obligations.">
    <div className="bha-controls"><label>Financial Year<select value={year} onChange={(event) => setYear(event.target.value)}><option>FY 2025/2026</option><option>FY 2026/2027</option></select></label><button type="button" onClick={exportCsv}><LuDownload size={14}/> Export</button></div>
    <section className="bha-summary" aria-label="Committed budget summary">
      <article><span className="bhc-icon"><LuWallet size={18}/></span><div><p>Committed Budget</p><strong>{money(committed)}</strong><small>Current filtered commitments</small></div></article>
      <article className="bha-share"><div><p>% of Total Budget</p><strong>{percent.toFixed(1)}%</strong><small>Committed against total budget</small></div><div className="bha-ring bhc-ring" style={{ '--share': `${Math.min(100, percent)}%` } as CSSProperties}><span>{percent.toFixed(0)}%</span></div></article>
    </section>
    <section className="bha-table-panel" aria-label="Budget commitments">
      <div className="bha-filters"><label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost center or commitment…"/></label><label className="sr-only" htmlFor="bhc-cost-centre">Cost centre</label><select id="bhc-cost-centre" value={costCentre} onChange={(event) => setCostCentre(event.target.value)}><option>All Cost Centres</option>{previewRows.map((row) => <option key={row.code} value={row.code}>{row.code} · {row.description}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="bha-table bhc-table"><thead><tr><th>Cost Center</th><th>Description</th><th>Committed Amount</th><th>No. of POs</th><th>Key Commitments</th></tr></thead><tbody>{rows.map((row) => <tr key={row.code}><td className="bha-code">{row.code}</td><td>{row.description}</td><td>{money(row.amount)}</td><td>{row.purchaseOrders}</td><td>{row.commitments}</td></tr>)}{!rows.length && <tr><td colSpan={5} className="bha-empty">No commitments match this search.</td></tr>}</tbody></table></div>
      <footer>Showing 1-{rows.length} of {rows.length} <span>Preview data · {year}</span></footer>
    </section>
  </DashboardPageLayout>;
}
