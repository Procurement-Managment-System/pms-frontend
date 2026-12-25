import { useEffect, useState } from 'react';
import { CATALOGUE_DECISION_HISTORY_PATH, type CatalogueDecisionHistoryEntry } from '../../components/approvals/CatalogueDecisionHistory.tsx';
import { CATALOGUE_QUEUE_PATH, type CatalogueQueueEntry } from '../../api/requisitions/catalogueWorkflow.ts';
import { requisitionsApi } from '../../api/requisitions/requisitions.ts';
import { notificationsApi } from '../../api/activity/notifications.ts';
import { listRecords } from '../useApiCollection.ts';
import { useRequestResult } from '../useRequestResult.ts';
import { catalogueWorkItems } from '../../utils/catalogueDecisions.ts';
import { getReviewableApprovals } from '../../utils/reviewerApprovals.ts';
import { buildDecisionHistoryRows } from '../../utils/approvalHistory.ts';

export type ReviewRow = {
  id: number; title: string; requester: string; date: string | null; catalogue: boolean; emergency?: boolean; status?: ReviewStatus;
};

export type ReviewStatus = "pending" | "approved" | "returned" | "rejected" | "in_review";

async function loadReviewerWork(signal: AbortSignal) {
  const [catalogue, legacy, decisions, history, alerts] = await Promise.allSettled([
    listRecords<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH, signal),
    requisitionsApi.listReview('', 100, signal),
    listRecords<CatalogueDecisionHistoryEntry>(CATALOGUE_DECISION_HISTORY_PATH, signal),
    requisitionsApi.listReviewHistory(signal),
    notificationsApi.list(signal),
  ]);
  const catalogueRows = catalogue.status === 'fulfilled' ? catalogue.value : [];
  const actionableCatalogueRows = catalogueRows.filter(row => catalogueWorkItems(row).some(work => work.kind === "review"));
  const catalogueIds = new Set(actionableCatalogueRows.map(row => row.id));
  const pending: ReviewRow[] = [
    ...actionableCatalogueRows
      .map(row => ({id: row.id, title: row.title, requester: row.requester_name || '—', date: row.submitted_at ?? null, catalogue: true, emergency:row.is_emergency})),
    ...getReviewableApprovals(legacy.status === 'fulfilled' ? legacy.value : [])
      .filter(row => !catalogueIds.has(row.id))
      .map(row => ({id: row.id, title: row.title, requester: row.requester_name || '—', date: row.submitted_at || row.created_at, catalogue: false, emergency:row.is_emergency})),
  ].sort((a,b) => String(a.date ?? '').localeCompare(String(b.date ?? '')));
  // Count the reviewer's latest recorded decision per requisition; actionable requests take precedence.
  const pendingIds = new Set(pending.map(row => row.id));
  const latest = new Map<number, ReviewRow & { status: ReviewStatus }>();
  const add = (row: ReviewRow & { status: ReviewStatus }) => {
    if (pendingIds.has(row.id)) return;
    if (!latest.has(row.id) || String(row.date ?? '') >= String(latest.get(row.id)!.date ?? '')) latest.set(row.id,row);
  };
  if (history.status === 'fulfilled') {
    for (const row of buildDecisionHistoryRows(history.value)) add({id:row.record.id,title:row.record.title,requester:row.record.requester_name || '—',date:row.date,catalogue:false,status:row.decision.toLowerCase() as ReviewStatus});
  }
  if (decisions.status === 'fulfilled') {
    for (const row of decisions.value.filter(row => row.stage === 'review')) add({id:row.requisition,title:row.title,requester:catalogueRows.find(item=>item.id===row.requisition)?.requester_name || '—',date:row.decided_at,catalogue:true,status:row.decision});
  }
  const counts = { approved: 0, returned: 0, rejected: 0 };
  for (const {status} of latest.values()) if (status === 'approved' || status === 'returned' || status === 'rejected') counts[status]++;
  const following = catalogueRows.filter(row => !pendingIds.has(row.id) && !latest.has(row.id) && (row.review_tasks.some(task => task.status === 'REVIEW' || task.status === 'PENDING' || task.status === 'IN_REVIEW') || row.groups.some(group => group.status === 'REVIEW' || group.status === 'PENDING'))).map(row => ({id:row.id,title:row.title,requester:row.requester_name || '—',date:row.submitted_at ?? null,catalogue:true,emergency:row.is_emergency,status:'in_review' as const}));
  const failureMessages = [catalogue, legacy, decisions, history].flatMap(result =>
    result.status === 'rejected' ? [result.reason instanceof Error ? result.reason.message : 'Some reviews could not be loaded.'] : []);
  return {
    failureMessage: [...new Set(failureMessages)].join(' '),
    pending, counts, rows: [...pending.map(row=>({...row,status:'pending' as const})), ...following, ...latest.values()],
    queueComplete: catalogue.status === 'fulfilled' && legacy.status === 'fulfilled',
    historyComplete: decisions.status === 'fulfilled' && history.status === 'fulfilled',
    unread: alerts.status === 'fulfilled' ? alerts.value.filter(item => !item.is_read).length : null,
  };
}

export function useReviewerWork() {
  const [revision,setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);
  const result = useRequestResult(loadReviewerWork,'Unable to load your review queue.',true,revision);
  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{path?:string}>).detail?.path ?? '';
      if(path.startsWith('/api/requisitions/') || path.startsWith('/api/notifications/')) setRevision(value=>value+1);
    };
    window.addEventListener('greenhill:records-changed',changed);
    return () => window.removeEventListener('greenhill:records-changed',changed);
  },[]);
  return {...result,refresh};
}
