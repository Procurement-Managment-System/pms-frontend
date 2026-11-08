import { useEffect, useMemo, useState } from 'react';
import { LuBell, LuCheck, LuCheckCheck, LuClock3, LuExternalLink, LuRefreshCw, LuTriangleAlert } from 'react-icons/lu';
import { listRecords } from '../hooks/useApiCollection.ts';
import { notificationsApi, notificationIsDelivery, notificationRelatedRequisitionId, notifyNotificationsChanged, type NotificationRecord } from '../api/activity/notifications.ts';
import { EventAlertsPanel } from '../components/activity/EventAlertsPanel.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';

type Tab = 'notifications' | 'actions';
type AgeFilter = 'all' | 'today' | '1-3-days' | 'over-3-days';
type UrgencyFilter = 'all' | 'urgent' | 'standard';
type StatusFilter = 'all' | 'unread' | 'read' | 'pending' | 'overdue';
type EscalationRule = {
  approval_level: number | null;
  route: number | null;
  escalate_after_hours: number;
  is_active: boolean;
};
type PendingAction = {
  request: RequisitionRecord;
  stageStartedAt: string | null;
};

const ageOptions: { value: AgeFilter; label: string }[] = [
  { value: 'all', label: 'Any age' },
  { value: 'today', label: 'Today' },
  { value: '1-3-days', label: '1–3 days' },
  { value: 'over-3-days', label: 'Over 3 days' },
];

function ageInDays(value: string | null | undefined): number | null {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, Date.now() - timestamp) / 86_400_000;
}

function ageMatches(value: string | null | undefined, filter: AgeFilter): boolean {
  if (filter === 'all') return true;
  const days = ageInDays(value);
  if (days == null) return false;
  if (filter === 'today') return days < 1;
  if (filter === '1-3-days') return days >= 1 && days <= 3;
  return days > 3;
}

function ageLabel(value: string | null | undefined): string {
  const days = ageInDays(value);
  if (days == null) return 'Age unavailable';
  if (days < 1 / 24) return 'Just now';
  if (days < 1) return `${Math.floor(days * 24)}h ago`;
  const wholeDays = Math.floor(days);
  return `${wholeDays} day${wholeDays === 1 ? '' : 's'} ago`;
}

function dateTime(value: string | null | undefined): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString('en-UG', { dateStyle: 'medium', timeStyle: 'short' });
}

function requestCode(id: number): string {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function escalationFor(action: PendingAction, rules: EscalationRule[]): EscalationRule | null {
  const candidates = rules.filter((rule) => rule.is_active && rule.approval_level === action.request.current_level && (rule.route == null || rule.route === action.request.workflow_route));
  candidates.sort((left, right) => Number(right.route != null) - Number(left.route != null));
  return candidates[0] ?? null;
}

function isOverdue(action: PendingAction, rules: EscalationRule[]): boolean | null {
  const rule = escalationFor(action, rules);
  const startedAt = action.stageStartedAt;
  if (!rule || !startedAt) return null;
  const timestamp = new Date(startedAt).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Date.now() - timestamp >= rule.escalate_after_hours * 3_600_000;
}

function badgeClass(tone: 'neutral' | 'urgent' | 'overdue' | 'read' | 'unread') {
  if (tone === 'urgent' || tone === 'overdue') return 'border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200';
  if (tone === 'unread') return 'border border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200';
  if (tone === 'read') return 'border border-line bg-surface text-muted';
  return 'border border-line bg-panel text-muted';
}

export function FinanceNotificationsPage({
  onOpenRequest,
  onOpenDelivery,
}: {
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
}) {
  const [tab, setTab] = useState<Tab>('notifications');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [relatedRequests, setRelatedRequests] = useState<Record<number, RequisitionRecord>>({});
  const [rules, setRules] = useState<EscalationRule[]>([]);
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [actionsLoading, setActionsLoading] = useState(true);
  const [notificationError, setNotificationError] = useState('');
  const [actionsError, setActionsError] = useState('');
  const [rulesError, setRulesError] = useState('');
  const [actionError, setActionError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyNotificationId, setBusyNotificationId] = useState<number | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [search, setSearch] = useState('');
  const [ageFilter, setAgeFilter] = useState<AgeFilter>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setNotificationLoading(true);
    setActionsLoading(true);
    setNotificationError('');
    setActionsError('');
    setRulesError('');
    setActionError('');

    void notificationsApi.list(signal)
      .then((items) => {
        if (signal.aborted) return;
        setNotifications(items);
        const requestIds = [...new Set(items.map(notificationRelatedRequisitionId).filter((id): id is number => id != null))];
        void Promise.allSettled(requestIds.map(async (id) => [id, await requisitionsApi.getVisible(id, signal)] as const))
          .then((results) => {
            if (signal.aborted) return;
            const loaded = Object.fromEntries(results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []));
            setRelatedRequests((current) => ({ ...current, ...loaded }));
          });
      })
      .catch((error: unknown) => { if (!signal.aborted) setNotificationError(error instanceof Error ? error.message : 'Notifications could not be loaded.'); })
      .finally(() => { if (!signal.aborted) setNotificationLoading(false); });

    void listRecords<EscalationRule>('/api/escalation-rules/', signal)
      .then((items) => { if (!signal.aborted) setRules(items); })
      .catch((error: unknown) => { if (!signal.aborted) setRulesError(error instanceof Error ? error.message : 'Escalation rules could not be loaded.'); });

    void requisitionsApi.listForReview(signal)
      .then(async (requests) => {
        const pending = await Promise.all(requests.map(async (request): Promise<PendingAction> => {
          let stageStartedAt = request.submitted_at;
          try {
            const tracking = await requisitionsApi.tracking(request.id, signal);
            const currentRoundReviews = (tracking.reviews ?? []).filter((review) => !request.submitted_at || review.created_at >= request.submitted_at);
            stageStartedAt = currentRoundReviews.at(-1)?.created_at ?? request.submitted_at;
          } catch {
            // Keep the request visible; age falls back to its submission time.
          }
          return { request, stageStartedAt };
        }));
        if (!signal.aborted) {
          setActions(pending);
          setRelatedRequests((current) => ({ ...current, ...Object.fromEntries(pending.map(({ request }) => [request.id, request])) }));
        }
      })
      .catch((error: unknown) => { if (!signal.aborted) setActionsError(error instanceof Error ? error.message : 'Finance pending actions could not be loaded.'); })
      .finally(() => { if (!signal.aborted) setActionsLoading(false); });

    return () => controller.abort();
  }, [refreshKey]);

  const actionByRequestId = useMemo(() => new Map(actions.map((action) => [action.request.id, action])), [actions]);
  const departments = useMemo(() => [...new Set(Object.values(relatedRequests).map((request) => request.department_name).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b)), [relatedRequests]);
  const overdueCount = actions.filter((action) => isOverdue(action, rules) === true).length;
  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const searchText = search.trim().toLocaleLowerCase();

  const filteredNotifications = useMemo(() => notifications.filter((item) => {
    const requisitionId = notificationRelatedRequisitionId(item);
    const action = requisitionId == null ? undefined : actionByRequestId.get(requisitionId);
    const relatedRequest = requisitionId == null ? undefined : relatedRequests[requisitionId];
    const department = action?.request.department_name ?? relatedRequest?.department_name ?? '';
    const emergency = action?.request.is_emergency === true || relatedRequest?.is_emergency === true || /emergency|urgent/i.test(`${item.title} ${item.message}`);
    const overdue = action ? isOverdue(action, rules) : null;
    const text = `${item.title} ${item.message} ${department} ${requisitionId == null ? '' : requestCode(requisitionId)}`.toLocaleLowerCase();
    if (searchText && !text.includes(searchText)) return false;
    if (!ageMatches(item.created_at, ageFilter)) return false;
    if (urgencyFilter === 'urgent' && !emergency) return false;
    if (urgencyFilter === 'standard' && emergency) return false;
    if (departmentFilter !== 'all' && department !== departmentFilter) return false;
    if (statusFilter === 'unread' && item.is_read) return false;
    if (statusFilter === 'read' && !item.is_read) return false;
    if (statusFilter === 'overdue' && overdue !== true) return false;
    if (statusFilter === 'pending' && !action) return false;
    return true;
  }), [notifications, actionByRequestId, relatedRequests, rules, searchText, ageFilter, urgencyFilter, departmentFilter, statusFilter]);

  const filteredActions = useMemo(() => actions.filter((action) => {
    const request = action.request;
    const overdue = isOverdue(action, rules);
    const text = `${request.title} ${request.department_name ?? ''} ${request.requester_name ?? ''} ${requestCode(request.id)} ${request.current_level_name ?? ''}`.toLocaleLowerCase();
    if (searchText && !text.includes(searchText)) return false;
    if (!ageMatches(action.stageStartedAt, ageFilter)) return false;
    if (urgencyFilter === 'urgent' && !request.is_emergency) return false;
    if (urgencyFilter === 'standard' && request.is_emergency) return false;
    if (departmentFilter !== 'all' && request.department_name !== departmentFilter) return false;
    if (statusFilter === 'overdue' && overdue !== true) return false;
    if (statusFilter === 'pending' && request.status !== 'SUBMITTED') return false;
    return true;
  }), [actions, rules, searchText, ageFilter, urgencyFilter, departmentFilter, statusFilter]);

  async function markRead(item: NotificationRecord) {
    if (item.is_read) return;
    setBusyNotificationId(item.id);
    setActionError('');
    try {
      const updated = await notificationsApi.markRead(item.id);
      setNotifications((current) => current.map((notification) => notification.id === item.id ? updated : notification));
      notifyNotificationsChanged();
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : 'This notification could not be marked as read.');
    } finally {
      setBusyNotificationId(null);
    }
  }

  async function markAllRead() {
    setMarkingAllRead(true);
    setActionError('');
    try {
      await notificationsApi.markAllRead();
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
      notifyNotificationsChanged();
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : 'Notifications could not be marked as read.');
    } finally {
      setMarkingAllRead(false);
    }
  }

  async function openNotification(item: NotificationRecord) {
    await markRead(item);
    const requisitionId = notificationRelatedRequisitionId(item);
    if (requisitionId == null) return;
    if (notificationIsDelivery(item)) onOpenDelivery(requisitionId);
    else onOpenRequest(requisitionId);
  }

  const statusOptions: { value: StatusFilter; label: string }[] = tab === 'notifications'
    ? [{ value: 'all', label: 'Any status' }, { value: 'unread', label: 'Unread' }, { value: 'read', label: 'Read' }, { value: 'overdue', label: 'Overdue' }]
    : [{ value: 'all', label: 'Any status' }, { value: 'pending', label: 'Pending' }, { value: 'overdue', label: 'Overdue' }];

  return (
    <section className="grid gap-4 text-content" aria-labelledby="finance-notifications-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[11px] text-muted">Finance / Notifications</p>
          <h1 id="finance-notifications-title" className="mb-1 mt-1 text-lg font-bold">Notifications &amp; pending actions</h1>
          <p className="m-0 text-xs text-muted">Track Finance approvals, unread alerts, and requests that have passed their configured response time.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold" onClick={() => setRefreshKey((value) => value + 1)} disabled={notificationLoading || actionsLoading}><LuRefreshCw size={14} className={notificationLoading || actionsLoading ? 'animate-spin' : ''}/>Refresh</button>
          <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold disabled:opacity-50" onClick={() => void markAllRead()} disabled={markingAllRead || notificationLoading || unreadCount === 0}><LuCheckCheck size={14}/>{markingAllRead ? 'Marking…' : 'Mark all read'}</button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3" aria-label="Finance notification summary">
        <article className="rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted">Unread alerts</p><strong className="mt-1 block text-lg">{notificationLoading ? '…' : unreadCount}</strong></article>
        <article className="rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted">Pending Finance actions</p><strong className="mt-1 block text-lg">{actionsLoading ? '…' : actions.length}</strong></article>
        <article className="rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted">Overdue by configured SLA</p><strong className="mt-1 block text-lg">{actionsLoading || !rules.length ? '—' : overdueCount}</strong></article>
      </div>

      <EventAlertsPanel
        role="finance"
        notifications={notifications}
        onOpenRequest={onOpenRequest}
        onOpenDelivery={onOpenDelivery}
        loading={notificationLoading}
        onMarkRead={(item) => void markRead(item)}
      />

      {rulesError && <p role="status" className="m-0 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">Overdue state is unavailable because escalation rules could not be loaded: {rulesError}</p>}
      {actionError && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">{actionError}</p>}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Finance work views">
        <button type="button" role="tab" aria-selected={tab === 'notifications'} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${tab === 'notifications' ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content'}`} onClick={() => { setTab('notifications'); setStatusFilter('all'); }}><LuBell className="mr-1 inline" size={13}/>Notifications ({notifications.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'actions'} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${tab === 'actions' ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content'}`} onClick={() => { setTab('actions'); setStatusFilter('all'); }}><LuCheck className="mr-1 inline" size={13}/>Pending actions ({actions.length})</button>
      </div>

      <section className="grid gap-3 rounded-xl border border-line bg-panel p-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Filter Finance work">
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Search<input className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Request, department, message"/></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Urgency<select className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content" value={urgencyFilter} onChange={(event) => setUrgencyFilter(event.target.value as UrgencyFilter)}><option value="all">All urgency</option><option value="urgent">Emergency / urgent</option><option value="standard">Standard</option></select></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Age<select className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content" value={ageFilter} onChange={(event) => setAgeFilter(event.target.value as AgeFilter)}>{ageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Department<select className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="all">All departments</option>{departments.map((department) => <option key={department} value={department}>{department}</option>)}</select></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Status<select className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      </section>

      {tab === 'notifications' ? (
        <section className="grid gap-3" aria-label="Finance notifications">
          {notificationError && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">Notifications could not be loaded: {notificationError}</p>}
          {notificationLoading && <p role="status" className="m-0 rounded-lg border border-line bg-panel p-5 text-center text-xs text-muted">Loading Finance notifications…</p>}
          {!notificationLoading && !notificationError && !filteredNotifications.length && <p className="m-0 rounded-lg border border-line bg-panel p-6 text-center text-xs text-muted">No notifications match these filters.</p>}
          {!notificationLoading && filteredNotifications.map((item) => {
            const requestId = notificationRelatedRequisitionId(item);
            const action = requestId == null ? undefined : actionByRequestId.get(requestId);
            const relatedRequest = requestId == null ? undefined : relatedRequests[requestId];
            const overdue = action ? isOverdue(action, rules) : null;
            const urgent = action?.request.is_emergency === true || relatedRequest?.is_emergency === true || /emergency|urgent/i.test(`${item.title} ${item.message}`);
            const department = action?.request.department_name ?? relatedRequest?.department_name;
            return <article key={item.id} className={`grid gap-3 rounded-xl border border-line bg-panel p-4 sm:grid-cols-[minmax(0,1fr)_auto] ${!item.is_read ? 'border-l-4 border-l-violet-500' : ''}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold">{item.title}</h2><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${badgeClass(item.is_read ? 'read' : 'unread')}`}>{item.is_read ? 'Read' : 'Unread'}</span><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${badgeClass(urgent ? 'urgent' : 'neutral')}`}>{urgent ? 'Urgent' : 'Standard'}</span>{overdue === true && <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold ${badgeClass('overdue')}`}><LuTriangleAlert size={11}/>Overdue</span>}</div>
                <p className="mb-2 mt-2 text-xs text-muted">{item.message}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted"><span className="inline-flex items-center gap-1"><LuClock3 size={12}/>{ageLabel(item.created_at)} · {dateTime(item.created_at)}</span><span>{department || 'Department not available'}</span>{requestId != null && <span>{requestCode(requestId)}</span>}</div>
              </div>
              <div className="flex items-start gap-2 sm:justify-end">
                {requestId != null && <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3 text-[10px] font-semibold text-white" onClick={() => void openNotification(item)}><LuExternalLink size={12}/>{notificationIsDelivery(item) ? 'Review delivery' : 'Open request'}</button>}
                {!item.is_read && <button type="button" className="h-8 rounded-lg border border-line px-3 text-[10px] font-semibold" disabled={busyNotificationId === item.id} onClick={() => void markRead(item)}>{busyNotificationId === item.id ? 'Saving…' : 'Mark read'}</button>}
              </div>
            </article>;
          })}
        </section>
      ) : (
        <section className="grid gap-3" aria-label="Finance pending actions">
          {actionsError && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">Pending Finance actions could not be loaded: {actionsError}</p>}
          {actionsLoading && <p role="status" className="m-0 rounded-lg border border-line bg-panel p-5 text-center text-xs text-muted">Loading pending Finance actions…</p>}
          {!actionsLoading && !actionsError && !filteredActions.length && <p className="m-0 rounded-lg border border-line bg-panel p-6 text-center text-xs text-muted">No pending actions match these filters.</p>}
          {!actionsLoading && filteredActions.map((action) => {
            const request = action.request;
            const overdue = isOverdue(action, rules);
            return <article key={request.id} className="grid gap-3 rounded-xl border border-line bg-panel p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold">{request.title || 'Purchase request'}</h2><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${badgeClass(request.is_emergency ? 'urgent' : 'neutral')}`}>{request.is_emergency ? 'Emergency' : 'Standard'}</span><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${badgeClass(overdue === true ? 'overdue' : 'neutral')}`}>{overdue === true ? 'Overdue' : overdue === false ? 'Pending' : 'SLA unavailable'}</span></div>
                <p className="mb-2 mt-2 text-xs text-muted">{requestCode(request.id)} · {request.department_name || 'Department unavailable'} · Requested by {request.requester_name || `User ${request.requester}`}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted"><span>{request.current_level_name || 'Finance approval'}</span><span>At this step {ageLabel(action.stageStartedAt)}</span><span>Since {dateTime(action.stageStartedAt)}</span><span>{ageLabel(request.submitted_at)} since submission</span></div>
                {overdue === null && <p className="mb-0 mt-2 text-[10px] text-muted">No matching active escalation rule or stage timestamp is available, so overdue status cannot be determined.</p>}
              </div>
              <div className="flex items-start sm:justify-end"><button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3 text-[10px] font-semibold text-white" onClick={() => onOpenRequest(request.id)}><LuExternalLink size={12}/>Review request</button></div>
            </article>;
          })}
        </section>
      )}
    </section>
  );
}
