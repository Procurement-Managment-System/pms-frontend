import { useMemo, useState } from 'react';
import { LuCircleCheck, LuClock3, LuFilter, LuPackage, LuTruck } from 'react-icons/lu';
import { DataTable, ProgressCell } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button, SearchInput } from '../design-system/ui/index.ts';
import { supplierDeliveryStatus } from '../lib/status/index.ts';
import { Dialog } from '../design-system/ui/index.ts';

type SupplierDelivery = { id:string; po:string; item:string; qty:string; date:string; status:string; progress:number; supplier?:string; requisition?:string; requestedBy?:string; department?:string; requestDate?:string; receivingStore?:string; carrier?:string; remarks?:string; grn?:string; sageStatus?:string; items?:{name:string;quantity:number;unit:string;unitPrice:number}[] };
const deliveries: SupplierDelivery[] = [
  { id:'DEL-2026-014', po:'PO-2026-045', item:'Laptop (HP ProBook 440)', qty:'10 pcs', date:'12 Nov 2026', status:'Delivered', progress:100, supplier:'ABC Supplies Ltd', requisition:'REQ-2026-078', requestedBy:'Jane Namb', department:'ICT Department', requestDate:'10 Nov 2026', receivingStore:'Secondary Store', carrier:'ABC Logistics', remarks:'Delivered in good condition.', grn:'Pending', sageStatus:'Pending', items:[{name:'Laptop – HP ProBook 440',quantity:10,unit:'Pcs',unitPrice:4500000},{name:'Office Stationery (Assorted)',quantity:50,unit:'Packs',unitPrice:25000},{name:'Laptop Bag',quantity:10,unit:'Pcs',unitPrice:120000}] },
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
  const [tab,setTab]=useState<string>('All Deliveries'); const [search,setSearch]=useState(''); const [status,setStatus]=useState('All Status'); const [selected,setSelected]=useState<SupplierDelivery|null>(null); const [detailTab,setDetailTab]=useState('Delivery Overview');
  const filtered=useMemo(()=>deliveries.filter(d=>(tab==='All Deliveries'||d.status===tab)&&(!search||`${d.id} ${d.po} ${d.item}`.toLowerCase().includes(search.toLowerCase()))&&(status==='All Status'||d.status===status)),[tab,search,status]);
  const count=(s:string)=>deliveries.filter(d=>d.status===s).length;
  return <section className="supplier-deliveries-page" aria-label="Supplier deliveries">
    <header><h1>Deliveries</h1><p>Track and manage delivery of goods and services for your purchase orders.</p></header>
    <div className="supplier-delivery-kpis"><article className="all"><LuPackage/><strong>12</strong><span>Total Deliveries</span></article><article className="done"><LuCircleCheck/><strong>7</strong><span>Delivered</span></article><article className="transit"><LuTruck/><strong>3</strong><span>In Transit</span></article><article className="pending"><LuClock3/><strong>1</strong><span>Pending</span></article><article className="delayed"><LuClock3/><strong>1</strong><span>Delayed</span></article></div>
    <nav className="supplier-delivery-tabs" aria-label="Filter deliveries">{states.map(s=><button key={s} className={tab===s?'active':''} onClick={()=>setTab(s)} type="button">{s}{s==='All Deliveries'?` (${deliveries.length})`: ` (${count(s)})`}</button>)}</nav>
    <div className="supplier-delivery-filters"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by PO number, delivery note or item…" /><select value={status} onChange={e=>setStatus(e.target.value)} aria-label="Filter by status"><option>All Status</option>{states.slice(1).map(s=><option key={s}>{s}</option>)}</select><button type="button" onClick={()=>{setSearch('');setStatus('All Status');setTab('All Deliveries')}}><LuFilter/>Filters</button></div>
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
        { key: 'actions', header: 'Actions', cell: (d) => <Button size="sm" variant="outline" onClick={() => { setSelected(d); setDetailTab('Delivery Overview'); }}>View</Button> },
      ]}
    />
    {selected && <Dialog open onClose={()=>setSelected(null)} size="lg" className="!max-w-4xl supplier-delivery-detail-dialog" title="Delivery Details" description="View delivery information, purchase order, items and receiving status." closeLabel="Close delivery details">
      <div className="supplier-delivery-detail">
        <div className="supplier-delivery-fact-grid">{[['Delivery Ref.',selected.id],['PO Number',selected.po],['Supplier',selected.supplier||'Not provided'],['Delivery Date',selected.date],['Status',selected.status]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
        <nav className="supplier-delivery-detail-tabs" role="tablist" aria-label="Delivery detail sections">{['Delivery Overview','Items & Quantities','Documents','Activity & History'].map(name=><button key={name} type="button" role="tab" aria-selected={detailTab===name} onClick={()=>setDetailTab(name)}>{name}</button>)}</nav>
        {detailTab==='Delivery Overview'&&<div className="supplier-delivery-detail-grid">
          <section><h3>Purchase Request (Requisition)</h3><dl><div><dt>Requisition No.</dt><dd>{selected.requisition||'Not recorded'}</dd></div><div><dt>Requested by</dt><dd>{selected.requestedBy||'Not recorded'}</dd></div><div><dt>Department</dt><dd>{selected.department||'Not recorded'}</dd></div><div><dt>Request Date</dt><dd>{selected.requestDate||'Not recorded'}</dd></div></dl></section>
          <section><h3>Ordered Items</h3><div className="supplier-delivery-items-table"><table><thead><tr><th>#</th><th>Item / Description</th><th>Quantity</th><th>Unit</th><th>Unit Price (UGX)</th><th>Total (UGX)</th></tr></thead><tbody>{(selected.items||[{name:selected.item,quantity:Number.parseInt(selected.qty,10)||0,unit:selected.qty.replace(/[0-9.\s]/g,'')||'—',unitPrice:0}]).map((item,index)=><tr key={`${item.name}-${index}`}><td>{index+1}</td><td>{item.name}</td><td>{item.quantity}</td><td>{item.unit}</td><td>{item.unitPrice.toLocaleString('en-UG')}</td><td>{(item.quantity*item.unitPrice).toLocaleString('en-UG')}</td></tr>)}</tbody></table><strong>Total Value <b>{selected.items?`UGX ${selected.items.reduce((sum,item)=>sum+item.quantity*item.unitPrice,0).toLocaleString('en-UG')}`:'Not provided'}</b></strong></div></section>
          <section><h3>Delivery Information</h3><dl><div><dt>Receiving Store</dt><dd>{selected.receivingStore||'Not recorded'}</dd></div><div><dt>Delivery Ref.</dt><dd>{selected.id}</dd></div><div><dt>Carrier</dt><dd>{selected.carrier||'Not recorded'}</dd></div><div><dt>Remarks</dt><dd>{selected.remarks||'No remarks recorded'}</dd></div></dl></section>
          <section className="supplier-delivery-progress"><h3>Delivery Progress</h3><div>{[['Ordered',selected.requestDate||'Date not recorded',true],['Delivered',selected.date,selected.status==='Delivered'],['Received (GRN)',selected.grn||'Pending',selected.grn==='Received'],['SAGE Sync',selected.sageStatus||'Pending',selected.sageStatus==='Synced']].map(([label,date,done])=><article key={String(label)} className={done?'done':''}><i>{done?'✓':''}</i><b>{label}</b><small>{date}</small></article>)}</div></section>
        </div>}
        {detailTab==='Items & Quantities'&&<section className="supplier-delivery-items-tab"><h3>Items &amp; Quantities</h3><p>{selected.qty} · {selected.item}</p><p>Receiving progress: {selected.progress}%</p></section>}
        {detailTab==='Documents'&&<section className="supplier-delivery-items-tab"><h3>Documents</h3><p>No delivery documents are attached to this delivery.</p></section>}
        {detailTab==='Activity & History'&&<section className="supplier-delivery-items-tab"><h3>Activity &amp; History</h3><p>Order placed · {selected.requestDate||'Date not recorded'}</p><p>Delivery status · {selected.status} · {selected.date}</p><p>Goods received note · {selected.grn||'Pending'}</p><p>SAGE synchronization · {selected.sageStatus||'Pending'}</p></section>}
      </div>
    </Dialog>}
  </section>;
}
