import { useEffect, useMemo, useState } from 'react';
import { LuBell, LuCheck, LuCheckCheck, LuClock3, LuExternalLink, LuRefreshCw } from 'react-icons/lu';
import { financeNotificationsApi, recipientNotificationsApi, notificationIsCatalogue, notificationIsDelivery, notificationRelatedRequisitionId, notifyNotificationsChanged, type FinanceNotification, type WorkNotificationsApi } from '../api/activity/notifications.ts';
import { EventAlertsPanel } from '../components/activity/EventAlertsPanel.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { formatDateTime } from '../lib/format/index.ts';
import { Input, Select } from '../design-system/ui/index.ts';

type Tab = 'notifications' | 'actions';
type AgeFilter = 'all' | 'today' | '1-3-days' | 'over-3-days';
type UrgencyFilter = 'all' | 'urgent' | 'standard';
type StatusFilter = 'all' | 'unread' | 'read' | 'pending' | 'overdue';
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

/** Who the page serves: Finance (the default, unchanged) or a Budget Holder on the same layout. */
export type NotificationsWorkspace = 'finance' | 'budget-holder';

const workspaces: Record<NotificationsWorkspace, {
  label: string;
  description: string;
  stageFallback: string;
  api: WorkNotificationsApi;
  listPending: (signal: AbortSignal) => Promise<RequisitionRecord[]>;
}> = {
  finance: {
    label: 'Finance',
    description: 'Track Finance approvals, unread alerts, and requests that have passed their configured response time.',
    stageFallback: 'Finance approval',
    api: financeNotificationsApi,
    listPending: (signal) => requisitionsApi.listForReview(signal),
  },
  'budget-holder': {
    label: 'Budget Holder',
    description: 'Track budget approvals, budget alerts, and requests that have passed their configured response time.',
    stageFallback: 'Budget Holder approval',
    api: recipientNotificationsApi,
    listPending: (signal) => requisitionsApi.listForBudgetHolderReview(signal),
  },
};

function requestCode(id: number): string {
  return `REQ-${String(id).padStart(4, '0')}`;
}

export function FinanceNotificationsPage({
  onOpenRequest,
  onOpenDelivery,
  onOpenCatalogue,
  workspace = 'finance',
}: {
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  onOpenCatalogue?: () => void;
  workspace?: NotificationsWorkspace;
}) {
  const { label, description, stageFallback, api, listPending } = workspaces[workspace];
  const [tab, setTab] = useState<Tab>('notifications');
  const [notifications, setNotifications] = useState<FinanceNotification[]>([]);
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [relatedRequests, setRelatedRequests] = useState<Record<number, RequisitionRecord>>({});
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [actionsLoading, setActionsLoading] = useState(true);
  const [notificationError, setNotificationError] = useState('');
  const [actionsError, setActionsError] = useState('');
  const [actionError, setActionError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyNotificationId, setBusyNotificationId] = useState<number | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [search, setSearch] = useState('');
  const [ageFilter, setAgeFilter] = useState<AgeFilter>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  // Keep the active notification feed focused on unread items. Read history
  // remains available through the explicit Read status filter.
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unread');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void api.list(signal)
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

    void listPending(signal)
      .then((requests) => {
        const pending = requests.filter((request) => request.can_review).map((request) => ({
          request, stageStartedAt: request.submitted_at,
        }));
        if (!signal.aborted) {
          setActions(pending);
          setRelatedRequests((current) => ({ ...current, ...Object.fromEntries(pending.map(({ request }) => [request.id, request])) }));
        }
      })
      .catch((error: unknown) => { if (!signal.aborted) setActionsError(error instanceof Error ? error.message : `${label} pending actions could not be loaded.`); })
      .finally(() => { if (!signal.aborted) setActionsLoading(false); });

    return () => controller.abort();
  }, [api, label, listPending, refreshKey]);

  function refreshNotifications() {
    setNotificationLoading(true);
    setActionsLoading(true);
    setNotificationError('');
    setActionsError('');
    setActionError('');
    setRefreshKey((value) => value + 1);
  }

  const actionByRequestId = useMemo(() => new Map(actions.map((action) => [action.request.id, action])), [actions]);
  const departments = useMemo(() => [...new Set(Object.values(relatedRequests).map((request) => request.department_name).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b)), [relatedRequests]);
  const pendingNotifications = useMemo(() => new Map(notifications.toReversed().flatMap((item) => {
    const id = notificationRelatedRequisitionId(item);
    return id !== null && item.action_required ? [[id, item] as const] : [];
  })), [notifications]);
  const overdueCount = actions.filter(({ request }) => pendingNotifications.get(request.id)?.is_overdue === true).length;
  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const searchText = search.trim().toLocaleLowerCase();

  const filteredNotifications = useMemo(() => notifications.filter((item) => {
    const requisitionId = notificationRelatedRequisitionId(item);
    const action = requisitionId == null ? undefined : actionByRequestId.get(requisitionId);
    const relatedRequest = requisitionId == null ? undefined : relatedRequests[requisitionId];
    const department = action?.request.department_name ?? relatedRequest?.department_name ?? '';
    const emergency = item.urgency === 'high';
    const overdue = item.is_overdue;
    const text = `${item.title} ${item.message} ${department} ${requisitionId == null ? '' : requestCode(requisitionId)}`.toLocaleLowerCase();
    if (searchText && !text.includes(searchText)) return false;
    if (!ageMatches(item.created_at, ageFilter)) return false;
    if (urgencyFilter === 'urgent' && !emergency) return false;
    if (urgencyFilter === 'standard' && emergency) return false;
    if (departmentFilter !== 'all' && department !== departmentFilter) return false;
    if (statusFilter === 'unread' && item.is_read) return false;
    if (statusFilter === 'read' && !item.is_read) return false;
    if (statusFilter === 'overdue' && overdue !== true) return false;
    if (statusFilter === 'pending' && !item.action_required) return false;
    return true;
  }), [notifications, actionByRequestId, relatedRequests, searchText, ageFilter, urgencyFilter, departmentFilter, statusFilter]);

  const filteredActions = useMemo(() => actions.filter((action) => {
    const request = action.request;
    const overdue = pendingNotifications.get(request.id)?.is_overdue ?? null;
    const text = `${request.title} ${request.department_name ?? ''} ${request.requester_name ?? ''} ${requestCode(request.id)} ${request.current_level_name ?? ''}`.toLocaleLowerCase();
    if (searchText && !text.includes(searchText)) return false;
    if (!ageMatches(action.stageStartedAt, ageFilter)) return false;
    if (urgencyFilter === 'urgent' && !request.is_emergency) return false;
    if (urgencyFilter === 'standard' && request.is_emergency) return false;
    if (departmentFilter !== 'all' && request.department_name !== departmentFilter) return false;
    if (statusFilter === 'overdue' && overdue !== true) return false;
    if (statusFilter === 'pending' && request.status !== 'SUBMITTED') return false;
    return true;
  }), [actions, pendingNotifications, searchText, ageFilter, urgencyFilter, departmentFilter, statusFilter]);

  async function markRead(item: Pick<FinanceNotification, 'id' | 'is_read'>) {
    if (item.is_read) return;
    setBusyNotificationId(item.id);
    setActionError('');
    try {
      const updated = await api.markRead(item.id);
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
      await api.markAllRead();
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
      notifyNotificationsChanged();
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : 'Notifications could not be marked as read.');
    } finally {
      setMarkingAllRead(false);
    }
  }

  async function openNotification(item: { id: number }) {
    if (busyNotificationId !== null) return;
    setBusyNotificationId(item.id);
    setActionError('');
    try {
      const current = await api.detail(item.id);
      const opened = await api.open(current.id);
      setNotifications((items) => items.map((notification) => notification.id === item.id ? opened : notification));
      notifyNotificationsChanged();
      if (notificationIsCatalogue(opened)) {
        onOpenCatalogue?.();
        return;
      }
      const requisitionId = notificationRelatedRequisitionId(opened);
      if (requisitionId == null) return;
      if (notificationIsDelivery(opened)) onOpenDelivery(requisitionId);
      else onOpenRequest(requisitionId);
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : 'Could not open this notification.');
    } finally {
      setBusyNotificationId(null);
    }
  }

  const statusOptions: { value: StatusFilter; label: string }[] = tab === 'notifications'
    ? [{ value: 'all', label: 'Any status' }, { value: 'unread', label: 'Unread' }, { value: 'read', label: 'Read' }, { value: 'overdue', label: 'Overdue' }]
    : [{ value: 'all', label: 'Any status' }, { value: 'pending', label: 'Pending' }, { value: 'overdue', label: 'Overdue' }];

  return (
    <section className="event-notifications-page grid gap-4 text-content" aria-labelledby="finance-notifications-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[11px] text-muted">{label} / Notifications</p>
          <h1 id="finance-notifications-title" className="mb-1 mt-1 text-lg font-bold">Notifications &amp; pending actions</h1>
          <p className="m-0 text-xs text-muted">{description}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold" onClick={refreshNotifications} disabled={notificationLoading || actionsLoading}><LuRefreshCw size={14} className={notificationLoading || actionsLoading ? 'animate-spin' : ''}/>Refresh</button>
          <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold disabled:opacity-50" onClick={() => void markAllRead()} disabled={markingAllRead || notificationLoading || unreadCount === 0}><LuCheckCheck size={14}/>{markingAllRead ? 'Marking…' : 'Mark all read'}</button>
        </div>
      </header>

      <div className="event-notifications-summary grid gap-3 sm:grid-cols-3" aria-label={`${label} notification summary`}>
        <article className="rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted">Unread alerts</p><strong className="mt-1 block text-lg">{notificationLoading ? '…' : unreadCount}</strong></article>
        <article className="rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted">Pending {label} actions</p><strong className="mt-1 block text-lg">{actionsLoading ? '…' : actions.length}</strong></article>
        <article className="rounded-xl border border-line bg-panel p-3"><p className="m-0 text-[10px] text-muted">Overdue according to {label} notifications</p><strong className="mt-1 block text-lg">{actionsLoading || notificationLoading ? '—' : overdueCount}</strong></article>
      </div>

      <EventAlertsPanel
        role={workspace}
        notifications={notifications}
        onOpenRequest={onOpenRequest}
        onOpenDelivery={onOpenDelivery}
        loading={notificationLoading}
        onMarkRead={(item) => void markRead(item)}
        onOpenAlert={(item) => void openNotification(item)}
      />

      {actionError && <FinanceAlert tone="error">{actionError}</FinanceAlert>}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={`${label} work views`}>
        <button type="button" role="tab" aria-selected={tab === 'notifications'} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${tab === 'notifications' ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content'}`} onClick={() => { setTab('notifications'); setStatusFilter('unread'); }}><LuBell className="mr-1 inline" size={13}/>Notifications ({unreadCount})</button>
        <button type="button" role="tab" aria-selected={tab === 'actions'} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${tab === 'actions' ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content'}`} onClick={() => { setTab('actions'); setStatusFilter('all'); }}><LuCheck className="mr-1 inline" size={13}/>Pending actions ({actions.length})</button>
      </div>

      <section className="grid gap-3 rounded-xl border border-line bg-panel p-3 sm:grid-cols-2 xl:grid-cols-5" aria-label={`Filter ${label} work`}>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Search<Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Request, department, message" /></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Urgency<Select value={urgencyFilter} onChange={(event) => setUrgencyFilter(event.target.value as UrgencyFilter)}><option value="all">All urgency</option><option value="urgent">Emergency / urgent</option><option value="standard">Standard</option></Select></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Age<Select value={ageFilter} onChange={(event) => setAgeFilter(event.target.value as AgeFilter)}>{ageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Select></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Department<Select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="all">All departments</option>{departments.map((department) => <option key={department} value={department}>{department}</option>)}</Select></label>
        <label className="grid gap-1 text-[10px] font-semibold text-muted">Status<Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</Select></label>
      </section>

      {tab === 'notifications' ? (
        <section className="grid gap-3" aria-label={`${label} notifications`}>
          {notificationError && <FinanceAlert tone="error">Notifications could not be loaded: {notificationError}</FinanceAlert>}
          {notificationLoading && <FinanceAlert tone="info">Loading {label} notifications…</FinanceAlert>}
          {!notificationLoading && !notificationError && !filteredNotifications.length && <FinanceAlert tone="info">No notifications match these filters.</FinanceAlert>}
          {!notificationLoading && filteredNotifications.map((item) => {
            const requestId = notificationRelatedRequisitionId(item);
            const action = requestId == null ? undefined : actionByRequestId.get(requestId);
            const relatedRequest = requestId == null ? undefined : relatedRequests[requestId];
            const overdue = item.is_overdue;
            const urgent = item.urgency === 'high';
            const department = action?.request.department_name ?? relatedRequest?.department_name;
            return <article key={item.id} className={`grid gap-3 rounded-xl border border-line bg-panel p-4 sm:grid-cols-[minmax(0,1fr)_auto] ${!item.is_read ? 'border-l-4 border-l-violet-500' : ''}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold">{item.title}</h2><FinanceStatusBadge status={item.is_read ? 'Read' : 'Unread'}/><FinanceStatusBadge status={urgent ? 'Urgent' : 'Standard'}/>{overdue === true && <FinanceStatusBadge status="Overdue"/>}</div>
                <p className="mb-2 mt-2 text-xs text-muted">{item.message}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted"><span className="inline-flex items-center gap-1"><LuClock3 size={12}/>{ageLabel(item.created_at)} · {formatDateTime(item.created_at)}</span><span>{department || 'Department not available'}</span>{requestId != null && <span>{requestCode(requestId)}</span>}</div>
              </div>
              <div className="flex items-start gap-2 sm:justify-end">
                {notificationIsCatalogue(item) && onOpenCatalogue && <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3 text-xs font-semibold text-white" disabled={busyNotificationId !== null} onClick={() => void openNotification(item)}>Review catalogue & categories</button>}
                {requestId != null && <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3 text-[10px] font-semibold text-white" disabled={busyNotificationId !== null} onClick={() => void openNotification(item)}><LuExternalLink size={12}/>{notificationIsDelivery(item) ? 'Review delivery' : 'Open request'}</button>}
                {!item.is_read && <button type="button" className="h-8 rounded-lg border border-line px-3 text-[10px] font-semibold" disabled={busyNotificationId === item.id} onClick={() => void markRead(item)}>{busyNotificationId === item.id ? 'Saving…' : 'Mark read'}</button>}
              </div>
            </article>;
          })}
        </section>
      ) : (
        <section className="grid gap-3" aria-label={`${label} pending actions`}>
          {actionsError && <FinanceAlert tone="error">Pending {label} actions could not be loaded: {actionsError}</FinanceAlert>}
          {actionsLoading && <FinanceAlert tone="info">Loading pending {label} actions…</FinanceAlert>}
          {!actionsLoading && !actionsError && !filteredActions.length && <FinanceAlert tone="info">No pending actions match these filters.</FinanceAlert>}
          {!actionsLoading && filteredActions.map((action) => {
            const request = action.request;
            const overdue = pendingNotifications.get(request.id)?.is_overdue ?? null;
            return <article key={request.id} className="grid gap-3 rounded-xl border border-line bg-panel p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold">{request.title || 'Purchase request'}</h2><FinanceStatusBadge status={request.is_emergency ? 'Urgent' : 'Standard'}>{request.is_emergency ? 'Emergency' : 'Standard'}</FinanceStatusBadge><FinanceStatusBadge status={overdue === true ? 'Overdue' : overdue === false ? 'Pending' : 'SLA unavailable'}/></div>
                <p className="mb-2 mt-2 text-xs text-muted">{requestCode(request.id)} · {request.department_name || 'Department unavailable'} · Requested by {request.requester_name || `User ${request.requester}`}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted"><span>{request.current_level_name || stageFallback}</span><span>Submitted {ageLabel(action.stageStartedAt)}</span><span>Due {formatDateTime(pendingNotifications.get(request.id)?.due_at)}</span><span>{ageLabel(request.submitted_at)} since submission</span></div>
                {overdue === null && <p className="mb-0 mt-2 text-[10px] text-muted">No deadline is available for this purchase request.</p>}
              </div>
              <div className="flex items-start sm:justify-end"><button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3 text-[10px] font-semibold text-white" onClick={() => onOpenRequest(request.id)}><LuExternalLink size={12}/>Review request</button></div>
            </article>;
          })}
        </section>
      )}
    </section>
  );
}
