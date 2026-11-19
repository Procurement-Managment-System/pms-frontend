import { useMemo, useState } from 'react';
import { LuCheck, LuDownload, LuPackageCheck, LuPenLine, LuSearch, LuSend, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { formatAmount, formatMoney } from '../lib/format/index.ts';
import { purchaseOrderStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { DataTable } from '../components/data/index.ts';

type OrderStatus = 'Awaiting signature' | 'Signed' | 'Sent to supplier' | 'Delivered';
type Order = { id:string; supplier:string; item:string; requisition:string; department:string; value:number; status:OrderStatus; updated:string; delivery?:string };
const initial:Order[]=[
{id:'PO-2026-0320',supplier:'ChemLab Uganda',item:'Laboratory reagents',requisition:'REQ-2398',department:'Clinical',value:9800000,status:'Awaiting signature',updated:'Today'},
{id:'PO-2026-0319',supplier:'CleanPro Ltd',item:'Cleaning supplies',requisition:'REQ-2385',department:'Administration',value:3150000,status:'Awaiting signature',updated:'Yesterday'},
{id:'PO-2026-0317',supplier:'HealthTech',item:'Linen and bedding',requisition:'REQ-2372',department:'Medical',value:7600000,status:'Awaiting signature',updated:'14 Nov 2026'},
{id:'PO-2026-0316',supplier:'FurniCo',item:'Office chairs',requisition:'REQ-2379',department:'Administration',value:6400000,status:'Awaiting signature',updated:'13 Nov 2026'},
{id:'PO-2026-0314',supplier:'Medline Supplies',item:'Exam gloves',requisition:'REQ-2368',department:'Medical',value:4300000,status:'Signed',updated:'13 Nov 2026'},
{id:'PO-2026-0309',supplier:'MedSupply Ltd',item:'Surgical consumables',requisition:'REQ-2366',department:'Medical',value:14200000,status:'Sent to supplier',updated:'12 Nov 2026',delivery:'Expected 19 Nov 2026'},
{id:'PO-2026-0301',supplier:'Paperline',item:'Printer toner and paper',requisition:'REQ-2351',department:'Administration',value:1250000,status:'Delivered',updated:'10 Nov 2026',delivery:'Delivered 10 Nov 2026'},
];
const statuses:Array<'All'|OrderStatus>=['All','Awaiting signature','Signed','Sent to supplier','Delivered'];
export function CfoPurchaseOrdersPage(){
 const [orders,setOrders]=useState(initial),[filter,setFilter]=useState<(typeof statuses)[number]>('All'),[query,setQuery]=useState(''),[department,setDepartment]=useState('All departments'),[supplier,setSupplier]=useState('All suppliers'),[selected,setSelected]=useState<Order|null>(null),[notice,setNotice]=useState('');
 const counts=useMemo(()=>Object.fromEntries(statuses.slice(1).map(s=>[s,orders.filter(o=>o.status===s).length])) as Record<OrderStatus,number>,[orders]);
 const visible=orders.filter(o=>(filter==='All'||o.status===filter)&&(department==='All departments'||o.department===department)&&(supplier==='All suppliers'||o.supplier===supplier)&&(!query.trim()||`${o.id} ${o.supplier} ${o.requisition} ${o.department} ${o.item}`.toLowerCase().includes(query.trim().toLowerCase())));
 const departments=[...new Set(orders.map(o=>o.department))],suppliers=[...new Set(orders.map(o=>o.supplier))];
 function exportCsv(){const rows=[['PO No.','Supplier','Requisition','Department','Value (UGX)','Status','Updated'],...visible.map(o=>[o.id,o.supplier,o.requisition,o.department,o.value,o.status,o.updated])];const blob=new Blob([rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cfo-purchase-orders.csv';a.click();URL.revokeObjectURL(url);}
 function sign(order:Order){setOrders(current=>current.map(o=>o.id===order.id?{...o,status:'Signed',updated:'Today'}:o));setSelected(null);setNotice(`${order.id} marked signed in this frontend preview. Signature is not yet connected to the backend.`);}
 return <DashboardPageLayout eyebrow="Home / Procurement / Purchase orders" title="Purchase orders" description="Sign purchase orders before procurement releases them to suppliers, and follow each one until it is delivered." className="cfo-purchase-orders" controls={<button type="button" onClick={exportCsv} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuDownload className="mr-1 inline" size={14}/>Export</button>}>
 {notice&&<div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-xs">{notice}<button type="button" aria-label="Dismiss notice" onClick={()=>setNotice('')}><LuX size={15}/></button></div>}
 <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Purchase order status summary">{[
 {label:'Awaiting signature',icon:LuPenLine,tone:'amber',note:'Needs your signature'}, {label:'Signed',icon:LuCheck,tone:'blue',note:'Waiting for procurement to send'}, {label:'Sent to supplier',icon:LuSend,tone:'violet',note:'Awaiting delivery'}, {label:'Delivered',icon:LuPackageCheck,tone:'green',note:'This financial year'}
 ].map(x=><article key={x.label} className="flex min-h-[76px] items-center gap-3 rounded-xl border border-line bg-panel p-3"><span className={`grid size-9 place-items-center rounded-lg cfo-po-icon cfo-po-icon--${x.tone}`}><x.icon size={16}/></span><div><p className="mb-0 text-[10px] text-muted">{x.label}</p><strong className="block text-base leading-5">{x.label==='Awaiting signature'?counts['Awaiting signature']:counts[x.label as OrderStatus]}</strong><small className="text-[9px] text-muted">{x.label==='Awaiting signature'?`${formatMoney(orders.filter(o=>o.status==='Awaiting signature').reduce((s,o)=>s+o.value,0))} pending`:x.note}</small></div></article>)}</section>
 <div className="flex flex-wrap gap-2" role="tablist" aria-label="Purchase orders by status">{statuses.map(s=><button key={s} type="button" role="tab" aria-selected={filter===s} onClick={()=>setFilter(s)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${filter===s?'border-accent bg-accent text-white':'border-line bg-panel text-content hover:border-accent hover:text-accent'}`}>{s} ({s==='All'?orders.length:counts[s]})</button>)}</div>
 
      <DataTable
        label="Purchase orders"
        minWidthClass="min-w-190"
        toolbar={
          <div className="grid gap-2 lg:grid-cols-[minmax(240px,1fr)_170px_170px]">
            <label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted">
              <LuSearch size={14} />
              <span className="sr-only">Search purchase orders</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search PO number, supplier or requisition…"
                className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none"
              />
            </label>
            <label className="sr-only" htmlFor="cfo-po-department">
              Department
            </label>
            <select
              id="cfo-po-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"
            >
              <option>All departments</option>
              {departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="cfo-po-supplier">
              Supplier
            </label>
            <select
              id="cfo-po-supplier"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"
            >
              <option>All suppliers</option>
              {suppliers.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        }
        rows={visible}
        rowKey={(o) => o.id}
        empty={{
          title: 'No purchase orders match these filters',
          description: 'Try another status, department or supplier.',
        }}
        summary={`Showing ${visible.length} of ${orders.length} purchase orders`}
        footerNote="Procurement owns PO creation and dispatch"
        columns={[
          {
            key: 'id',
            header: 'PO No.',
            className: 'font-semibold text-accent',
            cell: (o) => o.id,
          },
          {
            key: 'supplier',
            header: 'Supplier',
            cell: (o) => (
              <>
                <strong className="block font-medium">{o.supplier}</strong>
                <small className="text-muted">{o.item}</small>
              </>
            ),
          },
          { key: 'requisition', header: 'Requisition', cell: (o) => o.requisition },
          { key: 'department', header: 'Department', cell: (o) => o.department },
          {
            key: 'value',
            header: 'Value (UGX)',
            align: 'end',
            className: 'font-semibold',
            cell: (o) => formatAmount(o.value),
          },
          {
            key: 'status',
            header: 'Status',
            cell: (o) => <StatusBadge status={purchaseOrderStatus(o.status)} />,
          },
          { key: 'updated', header: 'Updated', className: 'text-muted', cell: (o) => o.updated },
          {
            key: 'action',
            header: 'Action',
            className: 'whitespace-nowrap',
            cell: (o) => (
              <div className="flex items-center gap-2">
                {o.status === 'Awaiting signature' && (
                  <button
                    type="button"
                    onClick={() => sign(o)}
                    className="rounded-md bg-accent px-2.5 py-1.5 text-[10px] font-semibold text-white hover:brightness-110"
                  >
                    Sign PO
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(o)}
                  className="font-semibold text-accent hover:underline"
                >
                  View
                </button>
              </div>
            ),
          },
        ]}
      />

 {selected&&<div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section role="dialog" aria-modal="true" aria-labelledby="cfo-po-title" className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 shadow-xl"><div className="flex justify-between gap-4"><div><p className="mb-1 text-[10px] font-semibold uppercase text-muted">Purchase order details</p><h2 id="cfo-po-title" className="m-0 text-lg font-semibold">{selected.id}</h2></div><button type="button" aria-label="Close details" onClick={()=>setSelected(null)}><LuX size={18}/></button></div><dl className="mt-4 grid grid-cols-2 gap-4 text-xs">{[['Supplier',selected.supplier],['Item',selected.item],['Requisition',selected.requisition],['Department',selected.department],['Value',formatMoney(selected.value)],['Status',selected.status],['Updated',selected.updated],['Delivery',selected.delivery??'Not dispatched']].map(([k,v])=><div key={k}><dt className="text-muted">{k}</dt><dd className="mb-0 mt-1 font-semibold">{v}</dd></div>)}</dl>{selected.status==='Awaiting signature'&&<div className="mt-5 flex justify-end"><button type="button" onClick={()=>{if(selected)sign(selected)}} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white">Sign PO</button></div>}</section></div>}
 </DashboardPageLayout>;
}
