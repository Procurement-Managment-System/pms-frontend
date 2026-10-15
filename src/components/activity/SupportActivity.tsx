import { useEffect, useMemo, useRef, useState } from 'react';
import { LuArrowRight, LuDownload, LuRefreshCw, LuSearch, LuX } from 'react-icons/lu';
import { activityApi, type AuditActivityRecord, type SystemActivitySummary } from '../../api/activity';
import {
  filterSupportMessages,
  type SupportMessage,
  type SupportMessageFilter,
  type SupportStatus,
} from './supportUtils';

const initialMessages: SupportMessage[] = [
  {
    id: 'SUP-028',
    title: 'Unable to access department requests',
    category: 'Access',
    reportedBy: 'Peter Kizito',
    campus: 'Central School',
    received: 'Today, 09:35',
    message: 'I cannot see requests submitted by my department.',
    status: 'Open',
  },
  {
    id: 'SUP-027',
    title: 'Notification not appearing',
    category: 'Notifications',
    reportedBy: 'Joan Mbabazi',
    campus: 'Central School',
    received: 'Today, 08:50',
    message: 'The approval notification is not appearing in my account.',
    status: 'Open',
  },
  {
    id: 'SUP-026',
    title: 'Incorrect department assignment',
    category: 'Departments',
    reportedBy: 'Agnes Nakato',
    campus: 'North Campus',
    received: 'Yesterday',
    message: 'My account is showing the wrong department.',
    status: 'In progress',
  },
  {
    id: 'SUP-025',
    title: 'Delivery confirmation unavailable',
    category: 'Procurement',
    reportedBy: 'Mary Aine',
    campus: 'East Hill Campus',
    received: 'Yesterday',
    message: 'I cannot submit a delivery confirmation.',
    status: 'Open',
  },
  {
    id: 'SUP-024',
    title: 'Purchase order preview not loading',
    category: 'Procurement',
    reportedBy: 'Robert Kato',
    campus: 'Central School',
    received: '05 Oct',
    message: 'The purchase order preview stays blank when I open it.',
    status: 'Resolved',
  },
  {
    id: 'SUP-023',
    title: 'Unable to update supplier details',
    category: 'Suppliers',
    reportedBy: 'Sarah Wanyama',
    campus: 'North Campus',
    received: '04 Oct',
    message: 'Saving supplier contact details returns an error.',
    status: 'Open',
  },
  {
    id: 'SUP-022',
    title: 'Approval request missing',
    category: 'Approvals',
    reportedBy: 'David Okello',
    campus: 'East Hill Campus',
    received: '03 Oct',
    message: 'A submitted approval request is not in my queue.',
    status: 'In progress',
  },
  {
    id: 'SUP-021',
    title: 'Account access issue',
    category: 'Access',
    reportedBy: 'Grace Akello',
    campus: 'Central School',
    received: '02 Oct',
    message: 'I am unable to sign in to the procurement workspace.',
    status: 'Resolved',
  },
];

type Tab = 'Support inbox' | 'System activity';

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function SupportActivity({
  campuses,
  onReplySent,
}: {
  campuses: string[];
  onReplySent: () => void;
}) {
  const [tab, setTab] = useState<Tab>('Support inbox');
  const [activityRecords, setActivityRecords] = useState<AuditActivityRecord[]>([]);
  const [activityCount, setActivityCount] = useState(0);
  const [activitySummary, setActivitySummary] = useState<SystemActivitySummary | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [summaryError, setSummaryError] = useState('');
  const [activityPage, setActivityPage] = useState(1);
  const [activityModule, setActivityModule] = useState('');
  const [activityAction, setActivityAction] = useState('');
  const [activityQuery, setActivityQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [messages, setMessages] = useState(() =>
    initialMessages.map((message, index) => ({
      ...message,
      campus: campuses.length ? campuses[index % campuses.length] : message.campus,
    })),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [campus, setCampus] = useState('All campuses');
  const [statusFilter, setStatusFilter] = useState<SupportMessageFilter>('Open messages');
  const [reply, setReply] = useState('');
  const [replies, setReplies] = useState<Record<string, string[]>>({});
  const dialogRef = useRef<HTMLDialogElement>(null);

  const campusOptions = useMemo(() => ['All campuses', ...campuses], [campuses]);
  const filteredMessages = useMemo(
    () => filterSupportMessages(messages, query, campus, statusFilter),
    [messages, query, campus, statusFilter],
  );
  const selected = messages.find((message) => message.id === selectedId);
  const pageSize = 20;
  const activityPages = Math.max(1, Math.ceil(activityCount / pageSize));
  const actorsOnPage = new Set(activityRecords.filter((record) => record.actor !== null).map((record) => record.actor)).size;

  useEffect(() => {
    if (tab !== 'System activity') return;
    const controller = new AbortController();
    const params = {
      page: activityPage,
      module: activityModule,
      action: activityAction,
      search: activityQuery,
      date_from: dateFrom,
      date_to: dateTo,
    };
    setActivityLoading(true);
    setActivityError('');
    setSummaryError('');
    Promise.allSettled([
      activityApi.auditLogs(params, controller.signal),
      activityApi.systemSummary(controller.signal),
    ]).then(([logsResult, summaryResult]) => {
      if (controller.signal.aborted) return;
      if (logsResult.status === 'fulfilled') {
        setActivityRecords(logsResult.value.results);
        setActivityCount(logsResult.value.count);
      } else {
        setActivityError(logsResult.reason instanceof Error ? logsResult.reason.message : 'Unable to load system activity.');
      }
      if (summaryResult.status === 'fulfilled') {
        setActivitySummary(summaryResult.value);
      } else {
        setActivitySummary(null);
        setSummaryError(summaryResult.reason instanceof Error ? summaryResult.reason.message : 'Activity totals are unavailable.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setActivityLoading(false);
    });
    return () => controller.abort();
  }, [tab, activityPage, activityModule, activityAction, activityQuery, dateFrom, dateTo, refreshKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (selectedId) dialog?.showModal();
    return () => dialog?.close();
  }, [selectedId]);

  function exportRows() {
    const rows =
      tab === 'Support inbox'
        ? [
            ['Ticket', 'Issue', 'Category', 'Reported by', 'Campus', 'Received', 'Status'],
            ...filteredMessages.map((item) => [
              item.id,
              item.title,
              item.category,
              item.reportedBy,
              item.campus,
              item.received,
              item.status,
            ]),
          ]
        : [
            ['Date', 'Performed by', 'Action', 'Module', 'Details', 'Status'],
            ...activityRecords.map((item) => [
              item.created_at,
              item.actor_name ?? 'System',
              item.action,
              item.module,
              item.details || item.object_repr,
              item.status,
            ]),
          ];
    const blob = new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      tab === 'Support inbox' ? 'greenhill-support-messages.csv' : 'greenhill-system-activity.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function sendReply() {
    if (!selected || !reply.trim()) return;
    setReplies((current) => ({
      ...current,
      [selected.id]: [...(current[selected.id] ?? []), reply.trim()],
    }));
    setMessages((current) =>
      current.map((item) =>
        item.id === selected.id && item.status === 'Open'
          ? { ...item, status: 'In progress' }
          : item,
      ),
    );
    setReply('');
    setTab('Support inbox');
    setSelectedId(null);
    onReplySent();
  }

  return (
    <div className="support-activity">
      <div className="support-page-heading">
        <div>
          <h1>Support &amp; activity</h1>
          <p>Respond to staff challenges and review read-only system activity.</p>
        </div>
        <button className="support-export primary-button" type="button" onClick={exportRows}>
          <LuDownload size={16} aria-hidden="true" />
          Export {tab === 'Support inbox' ? 'messages' : 'activity'}
        </button>
      </div>
      <div className="support-tabs" role="tablist" aria-label="Support and activity views">
        {(['Support inbox', 'System activity'] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === 'Support inbox' ? (
        <>
          <div className="support-filters">
            <label className="support-search">
              <LuSearch size={18} aria-hidden="true" />
              <input
                aria-label="Search messages"
                placeholder="Search message, staff member or ticket"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <select
              aria-label="Filter by campus"
              value={campus}
              onChange={(event) => setCampus(event.target.value)}
            >
              {campusOptions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as SupportMessageFilter)}
            >
              <option>Open messages</option>
              <option>In progress messages</option>
              <option>Resolved messages</option>
              <option>All messages</option>
            </select>
          </div>
          <section className="support-panel">
            <h2>Reported challenges</h2>
            <div className="support-table-wrap">
              <table className="support-table">
                <thead>
                  <tr>
                    <th>Issue</th>
                    <th>Reported by</th>
                    <th>Campus</th>
                    <th>Received</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMessages.map((message) => (
                    <tr key={message.id}>
                      <td>
                        <strong>{message.title}</strong>
                        <small>
                          {message.id} · {message.category}
                        </small>
                      </td>
                      <td>{message.reportedBy}</td>
                      <td>{message.campus}</td>
                      <td>{message.received}</td>
                      <td>
                        <span
                          className={`support-status ${message.status.toLowerCase().replace(' ', '-')}`}
                        >
                          {message.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setSelectedId(message.id)}
                        >
                          Open <LuArrowRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredMessages.length && (
                <p className="support-empty">No messages match these filters.</p>
              )}
            </div>
            <div className="support-count">
              Showing {filteredMessages.length ? `1–${filteredMessages.length}` : '0'} of{' '}
              {filteredMessages.length} messages
            </div>
          </section>
        </>
      ) : (
        <section className="support-panel support-activity-panel">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2>System activity</h2>
              <p>Read-only audit events recorded across the system.</p>
            </div>
            <button className="secondary-button inline-flex items-center gap-2" type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={activityLoading}>
              <LuRefreshCw size={15} className={activityLoading ? 'animate-spin' : ''} /> Refresh activity
            </button>
          </div>

          <div className="support-activity-stats my-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-table p-3">
              <span>Recorded actions · last {activitySummary?.days ?? 30} days</span>
              <strong>{activitySummary?.available ? activitySummary.total.toLocaleString() : '—'}</strong>
              {activitySummary?.change_percent != null && <small>{activitySummary.change_percent > 0 ? '+' : ''}{activitySummary.change_percent}% vs previous period</small>}
            </div>
            <div className="rounded-lg border border-line bg-table p-3">
              <span>Users in displayed events</span>
              <strong>{actorsOnPage.toLocaleString()}</strong>
              <small>Distinct recorded actors on this page</small>
            </div>
            <div className="rounded-lg border border-line bg-table p-3">
              <span>Matching audit events</span>
              <strong>{activityCount.toLocaleString()}</strong>
              <small>Across all pages and selected filters</small>
            </div>
          </div>
          {summaryError && <p className="mb-3 text-sm text-amber-300">{summaryError}</p>}

          <div className="support-filters support-activity-filters">
            <label className="support-search">
              <LuSearch size={18} aria-hidden="true" />
              <input aria-label="Search audit activity" placeholder="Search activity details" value={activityQuery} onChange={(event) => { setActivityQuery(event.target.value); setActivityPage(1); }} />
            </label>
            <input aria-label="Filter activity module" placeholder="Module" value={activityModule} onChange={(event) => { setActivityModule(event.target.value); setActivityPage(1); }} />
            <select aria-label="Filter activity action" value={activityAction} onChange={(event) => { setActivityAction(event.target.value); setActivityPage(1); }}>
              <option value="">All actions</option>
              {['create', 'update', 'delete', 'view', 'approve', 'reject', 'return', 'login', 'logout', 'configure', 'other'].map((action) => <option key={action} value={action}>{action}</option>)}
            </select>
            <div className="support-activity-date-range">
              <label className="support-date-filter">
                <span>From date</span>
                <input
                  aria-label="Activity from date"
                  type="date"
                  value={dateFrom}
                  onChange={(event) => {
                    setDateFrom(event.target.value);
                    setActivityPage(1);
                  }}
                />
              </label>
              <label className="support-date-filter">
                <span>To date</span>
                <input
                  aria-label="Activity to date"
                  type="date"
                  value={dateTo}
                  onChange={(event) => {
                    setDateTo(event.target.value);
                    setActivityPage(1);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="support-activity-table-wrap overflow-x-auto">
            <table>
              <thead>
                <tr>
                  {['Date', 'Performed by', 'Action', 'Module', 'Details', 'Status'].map(
                    (heading) => (
                      <th key={heading}>{heading}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {activityRecords.map((record) => (
                  <tr key={record.id}>
                    <td>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Kampala' }).format(new Date(record.created_at))}</td>
                    <td>{record.actor_name ?? 'System'}</td>
                    <td>{record.action}</td>
                    <td>{record.module}</td>
                    <td>{record.details || record.object_repr || '—'}</td>
                    <td>{record.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {activityLoading && <p className="support-empty">Loading system activity…</p>}
            {activityError && <p className="support-empty" role="alert">{activityError}</p>}
            {!activityLoading && !activityError && !activityRecords.length && <p className="support-empty">No activity matches these filters.</p>}
          </div>
          <div className="support-count flex items-center justify-between gap-3">
            <span>Showing {activityCount ? (activityPage - 1) * pageSize + 1 : 0}–{Math.min(activityPage * pageSize, activityCount)} of {activityCount} audit events</span>
            <div className="flex items-center gap-2">
              <button className="text-button" type="button" disabled={activityPage <= 1 || activityLoading} onClick={() => setActivityPage((value) => Math.max(1, value - 1))}>Previous</button>
              <span>{activityPage} / {activityPages}</span>
              <button className="text-button" type="button" disabled={activityPage >= activityPages || activityLoading} onClick={() => setActivityPage((value) => Math.min(activityPages, value + 1))}>Next</button>
            </div>
          </div>
        </section>
      )}

      {selected && (
        <dialog
          ref={dialogRef}
          className="modal support-ticket-modal"
          aria-labelledby="support-ticket-title"
          onCancel={() => setSelectedId(null)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedId(null);
          }}
        >
          <div className="card-heading support-ticket-heading">
            <div>
              <h2 id="support-ticket-title">{selected.title}</h2>
              <span>
                {selected.id} · {selected.category}
              </span>
            </div>
            <button
              className="icon-button"
              type="button"
              aria-label="Close ticket details"
              onClick={() => setSelectedId(null)}
            >
              <LuX size={21} />
            </button>
          </div>
          <div className="support-ticket-meta">
            <div>
              <small>Submitted by</small>
              <strong>{selected.reportedBy}</strong>
            </div>
            <div>
              <small>Campus</small>
              <strong>{selected.campus}</strong>
            </div>
            <div>
              <small>Received</small>
              <strong>{selected.received}</strong>
            </div>
            <label>
              <small>Status</small>
              <select
                aria-label="Update ticket status"
                value={selected.status}
                onChange={(event) =>
                  setMessages((current) =>
                    current.map((item) =>
                      item.id === selected.id
                        ? { ...item, status: event.target.value as SupportStatus }
                        : item,
                    ),
                  )
                }
              >
                <option>Open</option>
                <option>In progress</option>
                <option>Resolved</option>
              </select>
            </label>
          </div>
          <div className="support-ticket-body">
            <small>Issue reported</small>
            <p>{selected.message}</p>
          </div>
          {(replies[selected.id] ?? []).map((item, index) => (
            <p className="support-reply" key={`${selected.id}-${index}`}>
              <strong>Admin response</strong>
              {item}
            </p>
          ))}
          <form
            className="support-reply-form"
            onSubmit={(event) => {
              event.preventDefault();
              sendReply();
            }}
          >
            <label htmlFor="support-reply-input">Reply to this issue</label>
            <textarea
              id="support-reply-input"
              placeholder="Write your response here…"
              value={reply}
              onChange={(event) => setReply(event.target.value)}
            />
            <div className="support-modal-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
              <button className="primary-button" type="submit" disabled={!reply.trim()}>
                Send response <LuArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
