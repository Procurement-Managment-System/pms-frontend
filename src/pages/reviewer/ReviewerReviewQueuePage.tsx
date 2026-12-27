import { useState } from 'react';
import { LuArrowUpRight } from 'react-icons/lu';
import { Badge, Button, DashboardPanel, DashboardTable, FilterPills, InlineAlert, PageHeader, SearchInput } from '../../design-system/index.ts';
import { ReviewerFrame } from '../../components/layout/ReviewerFrame.tsx';
import { RequestDrawer } from '../../components/approvals/CatalogueDecisionQueue.tsx';
import { useReviewerWork, type ReviewStatus } from '../../hooks/reviewer/useReviewerWork.ts';
import { formatDate } from '../../lib/format/index.ts';
import { StatusBadge } from '../../components/status/StatusBadge.tsx';
import { requisitionStatus } from '../../lib/status/index.ts';

const views: {value: ReviewStatus | 'all';label:string}[] = [
  {value:'pending',label:'Pending'}, {value:'in_review',label:'In review'}, {value:'approved',label:'Reviewed'},
  {value:'returned',label:'Returned'}, {value:'rejected',label:'Rejected'}, {value:'all',label:'All'},
];
const statusCode:Record<ReviewStatus,string>={pending:'SUBMITTED',in_review:'SUBMITTED',approved:'APPROVED',returned:'RETURNED_FOR_REVISION',rejected:'REJECTED'};
export function ReviewerReviewQueuePage({dark,toggleTheme,onReviewRequest}:{dark:boolean;toggleTheme:()=>void;onReviewRequest:(id:number)=>void}) {
  const {data,loading,error,refresh}=useReviewerWork();
  const [filter,setFilter]=useState('pending');
  const [query,setQuery]=useState('');
  const [drawerId,setDrawerId]=useState<number|null>(null);
  const rows=data?.rows ?? [];
  const shown=rows.filter(row=>(filter==='all'||row.status===filter)&&`${row.title} ${row.requester} REQ-${String(row.id).padStart(4,'0')}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <ReviewerFrame dark={dark} toggleTheme={toggleTheme} activePage="approvals" approvalCount={data?.queueComplete ? data.pending.length : undefined} mainClassName="purchase-main">
    <section className="reviewer-focused-dashboard mx-auto grid w-full gap-5">
      <PageHeader title="Reviews"/>
      {(error||(data&&(!data.queueComplete||!data.historyComplete)))&&<InlineAlert tone="error">{error||data?.failureMessage||'Some reviews could not be loaded.'} <button className="underline" type="button" onClick={refresh}>Retry</button></InlineAlert>}
      <DashboardPanel title="Review queue">
        <div className="mb-4 grid gap-3">
          <SearchInput value={query} onValueChange={setQuery} aria-label="Search requests" placeholder="Find a request"/>
          <FilterPills label="Review status" value={filter} onValueChange={setFilter} options={views.map(view=>({...view,count:(view.value==='pending' ? data?.queueComplete : view.value==='in_review' ? data?.queueComplete : data?.queueComplete&&data?.historyComplete) ? rows.filter(row=>view.value==='all'||row.status===view.value).length : undefined}))}/>
        </div>
        <DashboardTable headers={['Request','Requested by','Date','Status','Action']} className="reviewer-queue-table">
          {shown.map(row=><tr key={row.id}>
            <td><strong>{row.title||'Untitled request'}</strong>{row.emergency && <Badge tone="warning">Emergency</Badge>}<small className="block text-muted">REQ-{String(row.id).padStart(4,'0')}</small></td>
            <td>{row.requester}</td><td>{formatDate(row.date)}</td>
            <td>{row.status==='pending'?'Awaiting your review':row.status==='in_review'?'In review':row.status==='approved'?'Reviewed':<StatusBadge status={requisitionStatus(statusCode[row.status])}/>}</td>
            <td><Button size="sm" variant={row.status==='pending'?'primary':'outline'} aria-label={row.catalogue?`Open REQ-${String(row.id).padStart(4,'0')}`:`View PR-${String(row.id).padStart(4,'0')}`} onClick={()=>row.catalogue?setDrawerId(row.id):onReviewRequest(row.id)}>{row.status==='pending'?'Review':'View'}<LuArrowUpRight aria-hidden="true"/></Button></td>
          </tr>)}
        </DashboardTable>
        {loading&&!data?<p role="status" className="py-5 text-center text-muted">Loading reviews…</p>:!shown.length&&<p className="py-5 text-center text-muted">{data?.queueComplete?'No matching reviews.':'Some requests are unavailable.'}</p>}
      </DashboardPanel>
    </section>
    {drawerId!==null&&<RequestDrawer id={drawerId} onClose={()=>setDrawerId(null)} onChanged={refresh}/>}
  </ReviewerFrame>;
}
