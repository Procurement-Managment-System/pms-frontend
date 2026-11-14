import { useMemo, useState } from 'react';
import { LuAward, LuCircleCheck, LuFileCheck2, LuFileText, LuFilter, LuHistory, LuLayers, LuSearch, LuClock3 } from 'react-icons/lu';

const records = [
  { ref:'AWD-2026-001', type:'Award', title:'Supply of ICT Equipment', value:8500000, issued:'12 Mar 2026', end:'—', status:'Awarded' },
  { ref:'CN-2026-004', type:'Contract', title:'Supply of ICT Equipment (Contract)', value:7650000, issued:'15 Nov 2026', end:'14 Nov 2027', status:'Active' },
  { ref:'AWD-2026-002', type:'Award', title:'Office Stationery & Supplies', value:8750000, issued:'10 Nov 2026', end:'—', status:'Awarded' },
  { ref:'CN-2026-013', type:'Contract', title:'Office Stationery & Supplies (Contract)', value:8750000, issued:'01 Dec 2026', end:'31 Jul 2027', status:'Active' },
  { ref:'AWD-2026-003', type:'Award', title:'School Furniture (Desks & Chairs)', value:40000000, issued:'03 Nov 2026', end:'—', status:'Awarded' },
  { ref:'CN-2026-015', type:'Contract', title:'School Furniture (Contract)', value:54000000, issued:'05 Dec 2026', end:'09 Jul 2027', status:'Expiring Soon' },
  { ref:'AWD-2026-004', type:'Award', title:'Cleaning Materials & Supplies', value:6200000, issued:'03 Nov 2026', end:'—', status:'Pending' },
  { ref:'CN-2026-009', type:'Contract', title:'Cleaning Materials & Supplies (Contract)', value:6200000, issued:'05 Jan 2026', end:'04 Jan 2028', status:'Completed' },
];

export function SupplierContractsAwardsPage() {
  const [tab, setTab] = useState('All Records');
  const [search, setSearch] = useState('');
  const visible = useMemo(() => records.filter((item) => (tab === 'All Records' || item.type === tab.slice(0,-1)) && `${item.ref} ${item.title} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [tab,search]);
  return <section className="supplier-po-page supplier-contracts-page" aria-label="Supplier contracts and awards">
    <header className="supplier-contracts-heading"><div className="supplier-contracts-mark"><LuFileCheck2/></div><div><h1>Contracts &amp; Awards</h1><p>Track your successful bids and manage contracts issued to your company.</p></div><button type="button"><LuHistory/>View Award History</button></header>
    <div className="supplier-contracts-stats"><article className="total"><LuFileText/><strong>10</strong><span>Total Records</span><small>Awards &amp; Contracts</small></article><article className="awards"><LuAward/><strong>5</strong><span>Awards</span><small>4 Awarded · 1 Pending</small></article><article className="contracts"><LuFileCheck2/><strong>4</strong><span>Contracts</span><small>3 Active · 1 Expiring</small></article><article className="soon"><LuClock3/><strong>1</strong><span>Expiring Soon</span><small>Within 60 days</small></article><article className="completed"><LuCircleCheck/><strong>1</strong><span>Completed</span><small>Contract(s)</small></article></div>
    <div className="supplier-contracts-toolbar"><div className="supplier-contracts-tabs">{(['All Records','Awards','Contracts'] as const).map((name)=><button type="button" className={tab===name?'active':''} onClick={()=>setTab(name)} key={name}>{name==='All Records'?<LuLayers/>:name==='Awards'?<LuAward/>:<LuFileCheck2/>}{name} ({name==='All Records'?10:5})</button>)}</div><label><LuSearch/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by title, reference or RFQ…"/></label><button type="button" className="supplier-contracts-filter" onClick={()=>setSearch('')}><LuFilter/>Filter</button></div>
    <section className="supplier-contracts-table-card"><div className="supplier-po-table-scroll"><table><thead><tr>{['Ref No.','Type','Title / Description','Value (UGX)','Date Issued','End Date','Status','Action'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visible.map(item=><tr key={item.ref}><td className="supplier-po-number">{item.ref}</td><td><span className={`supplier-contract-type ${item.type.toLowerCase()}`}>{item.type}</span></td><td className="supplier-contract-title">{item.title}</td><td>UGX {item.value.toLocaleString('en-US')}</td><td>{item.issued}</td><td>{item.end}</td><td><span className={`supplier-contract-status ${item.status.toLowerCase().replace(' ','-')}`}>{item.status}</span></td><td><button type="button">View</button></td></tr>)}{!visible.length&&<tr><td colSpan={8} className="supplier-po-empty">No records match your search.</td></tr>}</tbody></table></div></section>
  </section>;
}
