import { useMemo, useState } from 'react';
import { LuCircleCheck, LuClock3, LuFilter, LuPackage, LuTruck } from 'react-icons/lu';
import { DataTable, ProgressCell } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button, SearchInput, SearchableSelect } from '../design-system/ui/index.ts';
import { supplierDeliveryStatus } from '../lib/status/index.ts';

const deliveries = [
  { id:'DEL-2026-014', po:'PO-2026-045', item:'Laptop (HP ProBook 440)', qty:'10 pcs', date:'12 Nov 2026', status:'Delivered', progress:100 },
  { id:'DEL-2026-013', po:'PO-2026-044', item:'Office Stationery (Assorted)', qty:'50 packs', date:'10 Nov 2026', status:'Delivered', progress:100 },
  { id:'DEL-2026-012', po:'PO-2026-043', item:'School Desks & Chairs', qty:'30 sets', date:'08 Nov 2026', status:'In Transit', progress:60 },
  { id:'DEL-2026-011', po:'PO-2026-042', item:'Cleaning Materials', qty:'20 cartons', date:'07 Nov 2026', status:'Pending', progress:0 },
  { id:'DEL-2026-010', po:'PO-2026-041', item:'Projector & Accessories', qty:'5 sets', date:'05 Nov 2026', status:'Delivered', progress:100 },
  { id:'DEL-2026-009', po:'PO-2026-040', item:'Printing Paper (A4, 80gsm)', qty:'100 reams', date:'02 Nov 2026', status:'Delayed', progress:40 },
  { id:'DEL-2026-008', po:'PO-2026-039', item:'ICT Accessories (Cables, Mice)', qty:'25 pcs', date:'30 Oct 2026', status:'In Transit', progress:75 },
  { id:'DEL-2026-007', po:'PO-2026-038', item:'Whiteboards', qty:'10 units', date:'28 Oct 2026', status:'Delivered', progress:100 },
];
const states = ['All Deliveries','Pending','In Transit','Delivered','Delayed'] as const;
export function SupplierDeliveriesPage() {
  const [tab,setTab]=useState<string>('All Deliveries'); const [search,setSearch]=useState(''); const [status,setStatus]=useState('All Status');
  const filtered=useMemo(()=>deliveries.filter(d=>(tab==='All Deliveries'||d.status===tab)&&(!search||`${d.id} ${d.po} ${d.item}`.toLowerCase().includes(search.toLowerCase()))&&(status==='All Status'||d.status===status)),[tab,search,status]);
  const count=(s:string)=>deliveries.filter(d=>d.status===s).length;
  return <section className="supplier-deliveries-page" aria-label="Supplier deliveries">
    <header><h1>Deliveries</h1><p>Track and manage delivery of goods and services for your purchase orders.</p></header>
    <div className="supplier-delivery-kpis"><article className="all"><LuPackage/><strong>12</strong><span>Total Deliveries</span></article><article className="done"><LuCircleCheck/><strong>7</strong><span>Delivered</span></article><article className="transit"><LuTruck/><strong>3</strong><span>In Transit</span></article><article className="pending"><LuClock3/><strong>1</strong><span>Pending</span></article><article className="delayed"><LuClock3/><strong>1</strong><span>Delayed</span></article></div>
    <nav className="supplier-delivery-tabs" aria-label="Filter deliveries">{states.map(s=><button key={s} className={tab===s?'active':''} onClick={()=>setTab(s)} type="button">{s}{s==='All Deliveries'?` (${deliveries.length})`: ` (${count(s)})`}</button>)}</nav>
    <div className="supplier-delivery-filters"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by PO number, delivery note or item…" /><SearchableSelect value={status} onChange={e=>setStatus(e.target.value)} aria-label="Filter by status"><option>All Status</option>{states.slice(1).map(s=><option key={s}>{s}</option>)}</SearchableSelect><button type="button" onClick={()=>{setSearch('');setStatus('All Status');setTab('All Deliveries')}}><LuFilter/>Filters</button></div>
    <DataTable
      label="Deliveries"
      rows={filtered}
      rowKey={(d) => d.id}
      empty={{ title: 'No deliveries match these filters.' }}
      columns={[
        { key: 'ref', header: 'Delivery Ref', className: 'font-semibold', cell: (d) => d.id },
        { key: 'po', header: 'PO Number', cell: (d) => d.po },
        { key: 'item', header: 'Item / Description', cell: (d) => d.item },
        { key: 'quantity', header: 'Quantity', cell: (d) => d.qty },
        { key: 'date', header: 'Delivery Date', className: 'whitespace-nowrap', cell: (d) => d.date },
        { key: 'status', header: 'Status', cell: (d) => <StatusBadge status={supplierDeliveryStatus(d.status)} /> },
        { key: 'progress', header: 'Progress', cell: (d) => <ProgressCell tone="success" percent={d.progress} /> },
        { key: 'actions', header: 'Actions', cell: (d) => <Button size="sm" variant="outline" onClick={() => setSearch(d.id)}>View</Button> },
      ]}
    />
  </section>;
}
