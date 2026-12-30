import { useMemo, useState } from 'react';
import { Badge, Button, DashboardPanel, DashboardTable, FilterPills, SearchInput } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { useCatalogueQueue } from '../../hooks/useCatalogueQueue.ts';
import type { CatalogueQueueEntry } from '../../api/requisitions/catalogueWorkflow.ts';
import { catalogueWorkItems } from '../../utils/catalogueDecisions.ts';
import {
  CATALOGUE_DECISION_HISTORY_PATH,
  type CatalogueDecisionHistoryEntry,
} from './CatalogueDecisionHistory.tsx';
import { RequestDrawer } from './CatalogueDecisionQueue.tsx';

type Tab = 'waiting' | 'in_review' | 'approved' | 'returned' | 'rejected' | 'all';
type Row = { entry: CatalogueQueueEntry; tab: Exclude<Tab, 'all'> | 'other'; status: string };

const reference = (id: number) => `REQ-${String(id).padStart(4, '0')}`;
const decisionTab = { approved: 'approved', returned: 'returned', rejected: 'rejected' } as const;

/** Where a requisition stands for the signed-in person, in one word for a tab and a phrase for the row. */
export function requisitionRow(entry: CatalogueQueueEntry, myDecision?: CatalogueDecisionHistoryEntry['decision']): Row {
  const work = catalogueWorkItems(entry);
  if (work.length) {
    const unclaimed = work.some((item) => item.needsClaim);
    return { entry, tab: 'waiting', status: unclaimed ? 'Waiting for you · not claimed' : 'Waiting for you · claimed by you' };
  }
  const claimedElsewhere = entry.groups.find((group) => group.status === 'PENDING' && group.claimed_by_name);
  if (claimedElsewhere) return { entry, tab: 'in_review', status: `Claimed by ${claimedElsewhere.claimed_by_name}` };
  if (entry.groups.some((group) => group.status === 'REVIEW')) return { entry, tab: 'in_review', status: 'In review' };
  if (entry.groups.some((group) => group.status === 'PENDING')) return { entry, tab: 'in_review', status: 'Waiting for the approver' };
  if (myDecision) {
    const label = { approved: 'You approved', returned: 'You sent back', rejected: 'You rejected' }[myDecision];
    return { entry, tab: decisionTab[myDecision], status: label };
  }
  const statuses = new Set(entry.groups.map((group) => group.status));
  if (statuses.has('RETURNED')) return { entry, tab: 'returned', status: 'Returned for correction' };
  if (statuses.has('APPROVED')) return { entry, tab: 'approved', status: 'Approved' };
  if (statuses.has('REJECTED')) return { entry, tab: 'rejected', status: 'Rejected' };
  return { entry, tab: 'other', status: entry.status.replaceAll('_', ' ').toLowerCase() };
}

/**
 * All catalogue requisitions the signed-in person can act on or follow, in one table:
 * what is waiting for them (with its claim), what is in review elsewhere, and what they decided.
 */
export function CatalogueRequisitionsTable({ title = 'Requisitions', focusRequestId = null, onFocusClosed }: {
  title?: string;
  focusRequestId?: number | null;
  /** Called when the drawer closes, so a request opened from elsewhere does not open again next visit. */
  onFocusClosed?: () => void;
} = {}) {
  const queue = useCatalogueQueue();
  const history = useApiCollection<CatalogueDecisionHistoryEntry>(CATALOGUE_DECISION_HISTORY_PATH);
  const [tab, setTab] = useState<Tab>('waiting');
  const [search, setSearch] = useState('');
  // A request opened from elsewhere (the dashboard) starts open in the drawer.
  const [openId, setOpenId] = useState<number | null>(focusRequestId);

  const rows = useMemo(() => {
    // The latest decision of each request is the first in the newest-first history.
    const mine = new Map<number, CatalogueDecisionHistoryEntry['decision']>();
    for (const item of history.records) if (!mine.has(item.requisition)) mine.set(item.requisition, item.decision);
    return queue.records.map((entry) => requisitionRow(entry, mine.get(entry.id)));
  }, [queue.records, history.records]);
  const counts = (key: Tab) => (key === 'all' ? rows.length : rows.filter((row) => row.tab === key).length);
  const query = search.trim().toLowerCase();
  const shown = rows.filter(
    (row) =>
      (tab === 'all' || row.tab === tab) &&
      (!query ||
        `${reference(row.entry.id)} ${row.entry.title} ${row.entry.requester_name ?? ''} ${row.entry.destination ?? ''}`
          .toLowerCase()
          .includes(query)),
  );
  const tabs: [Tab, string][] = [
    ['waiting', 'Waiting for you'],
    ['in_review', 'In review'],
    ['approved', 'Approved'],
    ['returned', 'Returned'],
    ['rejected', 'Rejected'],
    ['all', 'All'],
  ];
  const loading = queue.loading || history.loading;
  const error = queue.error || history.error;

  return (
    <DashboardPanel title={title} className="catalogue-requisitions-table mb-5 w-full approval-queue-surface">
      <div className="mb-4 grid gap-3">
        <SearchInput aria-label="Search requisitions" placeholder="Find a request" value={search} onValueChange={setSearch} />
        <FilterPills label="Requisition views" value={tab} onValueChange={(value)=>setTab(value as Tab)} options={tabs.map(([key,label])=>({value:key,label,count:loading||error?undefined:counts(key)}))}/>
      </div>
      {error && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-danger-text">
          {error}
          <Button size="sm" variant="outline" onClick={() => { queue.reload(); history.reload(); }}>Try again</Button>
        </div>
      )}
      <div className="mt-3">
        <DashboardTable className="approval-queue-table" headers={['Request','School or shop','Requested by','Value (UGX)','Status','Needed by','Action']}>
            {shown.map(({ entry, status, tab: rowTab }) => (
              <tr key={entry.id} className="border-t border-line">
                <td><strong>{entry.title || 'Untitled request'}</strong>{entry.is_emergency&&<Badge tone="warning">Emergency</Badge>}<small className="block text-muted">{reference(entry.id)}</small></td>
                <td className="px-3 py-2">{entry.destination || '—'}</td>
                <td className="px-3 py-2">{entry.requester_name || '—'}</td>
                <td className="px-3 py-2">{entry.total == null ? '—' : formatMoney(entry.total)}</td>
                <td className="px-3 py-2">{rowTab === 'waiting' ? <Badge>{status}</Badge> : status}</td>
                <td className="px-3 py-2">{formatDate(entry.required_date)}</td>
                <td className="px-3 py-2">
                  <Button size="sm" variant={rowTab === 'waiting' ? 'primary' : 'outline'} aria-label={`Open ${reference(entry.id)}`} onClick={() => setOpenId(entry.id)}>
                    {rowTab==='waiting'?'Review':'View'}
                  </Button>
                </td>
              </tr>
            ))}
        </DashboardTable>
        {!loading && !error && !shown.length && (
          <p className="m-0 py-6 text-center text-sm text-muted">
            {tab === 'waiting' ? 'Nothing is waiting for you right now.' : 'No requisitions match this view.'}
          </p>
        )}
        {loading && <p role="status" className="m-0 py-6 text-center text-sm text-muted">Loading requisitions…</p>}
      </div>
      {openId !== null && (
        <RequestDrawer
          key={openId}
          id={openId}
          onClose={() => { setOpenId(null); onFocusClosed?.(); }}
          onChanged={() => { queue.reload(); history.reload(); }}
        />
      )}
    </DashboardPanel>
  );
}
