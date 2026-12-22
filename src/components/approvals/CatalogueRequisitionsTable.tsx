import { useMemo, useState } from 'react';
import { Badge, Button, Card, SearchInput } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { CATALOGUE_QUEUE_PATH, type CatalogueQueueEntry } from '../../api/requisitions/catalogueWorkflow.ts';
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
export function CatalogueRequisitionsTable({ title = 'Requisitions' }: { title?: string } = {}) {
  const queue = useApiCollection<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH);
  const history = useApiCollection<CatalogueDecisionHistoryEntry>(CATALOGUE_DECISION_HISTORY_PATH);
  const [tab, setTab] = useState<Tab>('waiting');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);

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
    <Card as="section" padding="sm" className="catalogue-requisitions-table mb-5 w-full" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">{title}</h2>
        <SearchInput
          aria-label="Search requisitions"
          placeholder="Search by number, title, requester or school"
          value={search}
          onValueChange={setSearch}
        />
      </div>
      <nav className="mt-3 flex flex-wrap gap-2" aria-label="Requisition views">
        {tabs.map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={tab === key ? 'primary' : 'outline'}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label} ({counts(key)})
          </Button>
        ))}
      </nav>
      {error && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-danger-text">
          {error}
          <Button size="sm" variant="outline" onClick={() => { queue.reload(); history.reload(); }}>Try again</Button>
        </div>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="bg-table text-xs text-muted">
            <tr>
              {['Request No.', 'Description', 'School or shop', 'Requested by', 'Value (UGX)', 'Status', 'Needed by', 'Action'].map((label) => (
                <th key={label} scope="col" className="px-3 py-2 font-semibold">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(({ entry, status, tab: rowTab }) => (
              <tr key={entry.id} className="border-t border-line">
                <td className="px-3 py-2 font-semibold">{reference(entry.id)}</td>
                <td className="px-3 py-2">{entry.title || 'Untitled request'}</td>
                <td className="px-3 py-2">{entry.destination || '—'}</td>
                <td className="px-3 py-2">{entry.requester_name || '—'}</td>
                <td className="px-3 py-2">{formatMoney(entry.total ?? 0)}</td>
                <td className="px-3 py-2">{rowTab === 'waiting' ? <Badge>{status}</Badge> : status}</td>
                <td className="px-3 py-2">{formatDate(entry.required_date)}</td>
                <td className="px-3 py-2">
                  <Button size="sm" variant={rowTab === 'waiting' ? 'primary' : 'outline'} aria-label={`Open ${reference(entry.id)}`} onClick={() => setOpenId(entry.id)}>
                    Open
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
          onClose={() => setOpenId(null)}
          onChanged={() => { queue.reload(); history.reload(); }}
        />
      )}
    </Card>
  );
}
