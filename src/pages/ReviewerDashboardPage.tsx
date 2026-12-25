import { useState } from 'react';
import { LuBell, LuClipboardList, LuPackage, LuWrench, LuLayers, LuChevronRight, LuCircleCheck, LuClock3, LuRotateCcw, LuCircleX } from 'react-icons/lu';
import { Button, DashboardPanel, DashboardTable, InlineAlert } from '../design-system/index.ts';
import { ReviewerFrame } from '../components/layout/ReviewerFrame.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { RequestDrawer } from '../components/approvals/CatalogueDecisionQueue.tsx';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useReviewerTopBar } from '../components/layout/reviewerNavigation.ts';
import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { formatDate, formatGreeting } from '../lib/format/index.ts';
import { useReviewerWork, type ReviewRow } from '../hooks/reviewer/useReviewerWork.ts';
import { useRequestResult } from '../hooks/useRequestResult.ts';
import { getReviewerDashboard } from '../api/reviewerDashboardApi.ts';

const loadCategories = (signal: AbortSignal) => getReviewerDashboard(10, signal);
const statusLabels = {pending:'Awaiting review',in_review:'In review',approved:'Reviewed',returned:'Returned',rejected:'Rejected'};

export function ReviewerDashboardPage({ dark, toggleTheme, onOpenRequests, onOpenRequest, onReviewRequest }: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests?: () => void;
  onOpenRequest?: (id: string) => void;
  onReviewRequest?: (id: number) => void;
}) {
  const [openCatalogue, setOpenCatalogue] = useState<number | null>(null);
  const [categoryRevision,setCategoryRevision] = useState(0);
  const {data, loading, error, refresh} = useReviewerWork();
  const categories = useRequestResult(loadCategories,'Request type totals unavailable.',true,categoryRevision);
  const topBar = useReviewerTopBar();
  const sessionUser = useCurrentSessionUser();
  const greeting = formatGreeting(useCurrentTime());
  const pending = data?.pending ?? [];
  const count = (value: number | undefined, complete: boolean | undefined) => loading && !data ? '…' : complete ? value ?? 0 : '—';
  const typeCount = (type:string) => categories.loading ? '…' : categories.error || !categories.data ? '—' : categories.data.requests_by_type[type] ?? 0;
  const recent = [...(data?.rows ?? [])].sort((a,b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))).slice(0,6);
  const open = (row: ReviewRow) => row.catalogue ? setOpenCatalogue(row.id) : row.status === 'pending' ? onReviewRequest?.(row.id) : onOpenRequest?.(String(row.id));
  const retry = () => { refresh(); setCategoryRevision(n=>n+1); };
  return (
    <ReviewerFrame dark={dark} toggleTheme={toggleTheme} activePage="overview" approvalCount={data?.queueComplete ? pending.length : undefined} mainClassName="purchase-main department-head-requests department-overview">
      <RoleDashboardLayout eyebrow="" title={`${greeting}, ${sessionUser?.name.trim() || 'Reviewer'}`} description="" className="procurement-role-dashboard reviewer-focused-dashboard" metrics={[
        {label:'Awaiting your review',value:count(pending.length,data?.queueComplete),icon:LuClipboardList,tone:'amber',onClick:onOpenRequests},
        {label:'Goods requests',value:typeCount('goods'),icon:LuPackage,tone:'blue'},
        {label:'Services requests',value:typeCount('services'),icon:LuWrench,tone:'green'},
        {label:'Goods & services',value:typeCount('mixed'),icon:LuLayers,tone:'violet'},
      ]}>
        {(error || categories.error || (data && (!data.queueComplete || !data.historyComplete || data.unread === null))) && <InlineAlert tone="error">{error || categories.error || data?.failureMessage || 'Some review information could not be loaded.'} <button type="button" onClick={retry} className="underline">Retry</button></InlineAlert>}
        <div className="reviewer-overview-panels">
          <DashboardPanel title="Review status">
            <dl className="reviewer-status-list">
              {[
                {label:'Awaiting review',value:count(pending.length,data?.queueComplete),icon:LuClock3},
                {label:'Reviewed',value:count(data?.counts.approved,data?.historyComplete),icon:LuCircleCheck},
                {label:'Returned',value:count(data?.counts.returned,data?.historyComplete),icon:LuRotateCcw},
                {label:'Rejected',value:count(data?.counts.rejected,data?.historyComplete),icon:LuCircleX},
              ].map(({label,value,icon:Icon})=><div key={label}><dt className="flex items-center gap-3"><Icon size={18} aria-hidden="true" className="text-muted"/>{label}</dt><dd className="m-0 font-semibold">{value}</dd></div>)}
            </dl>
          </DashboardPanel>
          <DashboardPanel title="My Tasks" action={onOpenRequests && <Button size="sm" variant="ghost" onClick={onOpenRequests}>View all</Button>}>
            <div className="reviewer-task-list">
              {loading&&!data?<p role="status" className="text-muted">Loading tasks…</p>:pending.length?pending.slice(0,3).map(row=><button type="button" key={row.id} onClick={()=>open({...row,status:'pending'})}><LuClipboardList size={18} aria-hidden="true" className="shrink-0 text-muted"/><span className="min-w-0 flex-1"><strong className="block">{row.title||'Untitled request'}</strong><small className="text-muted">{row.requester} · {formatDate(row.date)}</small></span><LuChevronRight size={16} aria-hidden="true"/></button>):<p className="text-muted">{data?.queueComplete?'No pending reviews.':'Review queue unavailable.'}</p>}
              <button type="button" onClick={()=>topBar?.openPage('Notifications')}><LuBell size={18} aria-hidden="true" className="shrink-0 text-muted"/><span className="flex-1">{data?.unread == null ? loading ? 'Loading alerts…':'Alerts unavailable':`${data.unread} unread ${data.unread === 1 ? 'alert':'alerts'}`}</span><LuChevronRight size={16} aria-hidden="true"/></button>
            </div>
          </DashboardPanel>
        </div>
        <DashboardPanel title="Recent Requests" action={onOpenRequests && <Button size="sm" variant="ghost" onClick={onOpenRequests}>View all</Button>}>
          {loading&&!data?<p role="status" className="p-4 text-muted">Loading requests…</p>:recent.length?<DashboardTable headers={['Request','Requested by','Date','Status','Action']} className="reviewer-queue-table">
            {recent.map(row=><tr key={row.id}><td><strong>{row.title||'Untitled request'}</strong><small className="block text-muted">REQ-{String(row.id).padStart(4,'0')}</small></td><td>{row.requester}</td><td>{formatDate(row.date)}</td><td>{row.status?statusLabels[row.status]:'—'}</td><td><Button size="sm" variant="outline" onClick={()=>open(row)}>{row.status==='pending'?'Review':'View'}</Button></td></tr>)}
          </DashboardTable>:<p className="p-4 text-muted">{data?.queueComplete&&data?.historyComplete?'No recent requests.':'Requests unavailable.'}</p>}
        </DashboardPanel>
      </RoleDashboardLayout>
      {openCatalogue !== null && <RequestDrawer id={openCatalogue} onClose={() => setOpenCatalogue(null)} onChanged={retry} />}
    </ReviewerFrame>
  );
}
