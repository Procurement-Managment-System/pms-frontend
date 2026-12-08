import { useEffect, useState } from 'react';
import { LuArrowRight, LuClock, LuUsers, LuCircleCheck, LuCircleX, LuSearch, LuFileText } from 'react-icons/lu';
import { boardApi, type BoardQueueItem, type BoardPersonalDecision } from '../../api/board/board.ts';
import { BoardInvitationBanner } from './BoardInvitationBanner.tsx';
import './boardApprovals.css';

const money = (value: string) => 'UGX ' + Number(value).toLocaleString('en-UG', { maximumFractionDigits: 2 });
const date = (value?: string | null) => value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set';

export function BoardApprovalsPage({ onReviewRequest, exceptionsOnly = false, dark = false }: {
  onReviewRequest: (requestId: number) => void; exceptionsOnly?: boolean; dark?: boolean;
}) {
  const [queue, setQueue] = useState<BoardQueueItem[]>([]);
  const [history, setHistory] = useState<BoardPersonalDecision[]>([]);
  const [tab, setTab] = useState<'pending' | 'voted' | 'completed'>('pending');
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('');
  const [sort, setSort] = useState('deadline');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.allSettled([boardApi.listQueue(controller.signal), boardApi.listHistory(controller.signal)]).then(([q, h]) => {
      if (controller.signal.aborted) return;
      if (q.status === 'fulfilled') { setQueue(q.value); setError(''); }
      else setError(q.reason instanceof Error ? q.reason.message : 'Could not load Board approvals.');
      if (h.status === 'fulfilled') { setHistory(h.value); setHistoryError(''); }
      else setHistoryError('Decision history is unavailable.');
      setLoading(false);
    });
    return () => controller.abort();
  }, [retry]);
  const scoped = <T extends BoardQueueItem>(items: T[]) => exceptionsOnly ? items.filter(x => x.exceptional) : items;
  const pending = scoped(queue), voted = scoped(history).filter(x => !x.closed), completed = scoped(history).filter(x => x.closed);
  const baseRows = tab === 'pending' ? pending : tab === 'voted' ? voted : completed;
  const reasons = [...new Set(baseRows.map(x => x.review_reason ?? 'Board approval'))];
  const rows = baseRows.filter(x =>
    [x.reference, x.id, x.title, x.department, x.requester].join(' ').toLowerCase().includes(search.toLowerCase())
    && (!reason || (x.review_reason ?? 'Board approval') === reason)).sort((a,b) =>
      sort === 'value' ? Number(b.total)-Number(a.total) :
      sort === 'recent' ? (b.submitted_at ?? '').localeCompare(a.submitted_at ?? '') :
      (a.decision_due ?? '9999').localeCompare(b.decision_due ?? '9999'));
  const metrics = [{ label: 'Awaiting my vote', value: pending.length, icon: LuClock }, { label: 'Awaiting outcome', value: voted.length, icon: LuUsers },
    { label: 'Board approved', value: completed.filter(x => x.outcome === 'approved').length, icon: LuCircleCheck },
    { label: 'Board rejected', value: completed.filter(x => x.outcome === 'rejected').length, icon: LuCircleX }];
  return <div className={`board-workspace ${dark ? 'theme-dark' : ''}`}>
    <header className="board-heading"><div><p className="text-sm text-muted">Board / {exceptionsOnly ? 'Exceptional approvals' : 'Approvals'}</p><h1>{exceptionsOnly ? 'Exceptional approvals' : 'Board approvals'}</h1><p className="text-muted">Review procurement requests and track collective Board outcomes.</p></div>
      <button type="button" className="board-outline" onClick={() => setTab('completed')}>Decision history</button></header>
    <BoardInvitationBanner onReviewRequest={onReviewRequest}/>
    {error && <p role="alert">{error} <button type="button" onClick={() => {setLoading(true); setRetry(x => x + 1);}}>Retry</button></p>}
    {historyError && <p role="alert">{historyError}</p>}
    <div className="board-alert"><LuClock size={22}/><div><strong>{loading ? 'Loading approvals' : `${pending.length} requests need your attention`}</strong><p>Review each request package before submitting your vote.</p></div></div>
    <div className="board-metrics">{metrics.map((m, i) => <article className="board-card board-metric" key={m.label}><div><span>{m.label}</span><m.icon className={`board-metric-icon tone-${i}`} size={22}/></div><strong>{loading || (i > 0 && historyError) ? '—' : m.value}</strong></article>)}</div>
    <section className="board-card"><h2>My assigned requests</h2><p className="text-sm text-muted">Your review queue and decisions</p>
      <nav className="board-tabs" aria-label="Board decision status">{([{key:'pending',label:'Awaiting my vote',count:pending.length},{key:'voted',label:'Voted – awaiting outcome',count:voted.length},{key:'completed',label:'Completed',count:completed.length}] as const).map(t => <button key={t.key} type="button" aria-pressed={tab===t.key} onClick={()=>{setTab(t.key);setReason('');}}>{t.label} <span>{t.count}</span></button>)}</nav>
      <div className="board-toolbar"><label className="board-search"><LuSearch/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by reference, request title or department" aria-label="Search Board requests"/></label>
      <select className="board-outline" value={reason} aria-label="Filter review reason" onChange={e=>setReason(e.target.value)}><option value="">All review reasons</option>{reasons.map(r=><option key={r}>{r}</option>)}</select>
      <select className="board-outline" value={sort} aria-label="Sort requests" onChange={e=>setSort(e.target.value)}><option value="deadline">Earliest deadline</option><option value="recent">Most recent</option><option value="value">Highest value</option></select></div>
      <div className="board-table-scroll"><table className="board-table"><thead><tr><th>Request details</th><th>Department</th><th>Estimated value</th><th>Review reason</th><th>{tab==='pending'?'Vote by':'My vote / outcome'}</th><th>Action</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={`${r.id}-${i}`}><td><div className="board-request"><LuFileText/><div><small>{r.reference ?? `REQ-${r.id}`}</small><strong>{r.title}</strong></div></div></td><td>{r.department ?? '—'}</td><td>{money(r.total)}</td><td><span className="board-badge">{r.review_reason ?? 'Board approval'}</span></td><td>{tab==='pending'?date(r.decision_due):<><span>{(r as BoardPersonalDecision).my_vote}</span><br/><small>{r.outcome || 'Awaiting outcome'}</small></>}</td><td>{tab==='pending' ? <button className="board-action" type="button" onClick={()=>onReviewRequest(r.id)}>Review &amp; vote <LuArrowRight/></button> : <span className="text-muted text-xs">{date((r as BoardPersonalDecision).voted_at)}</span>}</td></tr>)}</tbody></table></div>
      {loading ? <p role="status" className="board-empty">Loading requests…</p> : !rows.length && <p className="board-empty">No requests in this view.</p>}
    </section>
  </div>;
}
