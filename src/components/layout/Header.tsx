import { SearchableSelect } from '../../design-system/index.ts';
import { useAccess } from '../../access/useAccess.ts';
import { SessionWorkspaceContext, useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { CatalogueCartButton } from '../procurement/CatalogueCart.tsx';
import { usesNonApproverLayout } from '../../access/roleProfiles.ts';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CreateRequestButton } from './CreateRequestButton.tsx';
import { CreateRequestContext } from './CreateRequestContext.ts';
import {
  LuBell,
  LuMessageSquare,
  LuArrowRight,
  LuMenu,
  LuX,
  LuClipboardList,
  LuSettings,
  LuTruck,
  LuMoon,
  LuSun,
  LuLogOut,
} from 'react-icons/lu';
import { logout } from '../../services/logout.ts';
import type { DashboardData, Navigate } from '../../types';
import {
  getProfileDisplayName,
  getProfileInitials,
  readUserProfile,
  saveUserProfile,
  subscribeToUserProfile,
} from '../../services/profileStore.ts';
import { request } from '../../api/client.ts';
import {
  notificationAuditIssueId,
  openOversightIssue,
} from '../../lib/audit/oversightIssueLinks.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import {
  playNotificationSound,
  prepareNotificationSound,
} from '../../services/notificationSound.ts';
import {
  notificationClarificationId,
  notificationIsEmergencyApproval,
  notificationRelatedConfigurationChangeId,
} from '../../api/activity/notificationsModel.ts';
import { ClarificationDrawer } from '../Requests/ClarificationDrawer.tsx';
import { EmergencyDueChip } from '../approvals/EmergencyDueChip.tsx';
import {
  notificationIsApprovalRequest,
  notificationIsCatalogue,
  notificationIsDelivery,
  notificationRelatedRequisitionId,
  notifyNotificationsChanged,
  notificationsApi,
  type NotificationRecord,
} from '../../api/activity/notifications.ts';
import { formatDateTime } from '../../lib/format/index.ts';
import { NavigationSearch, type NavigationDestination } from './NavigationSearch.tsx';

interface HeaderProps {
  /** The requester dashboard supplies its live request search through this host. */
  requesterDashboardSearch?: boolean;
  navigationDestinations?: NavigationDestination[];
  onCheckoutCart?: () => void;
  onCreateRequest?: () => void;
  data: DashboardData | null;
  navigate: Navigate;
  openSidebar: () => void;
  onOpenRequest: (id: number) => void;
  onOpenApprovalRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  onOpenConfigurationChange: (id: string) => void;
  action?: ReactNode;
  previewAction?: ReactNode;
  /** Current theme and its toggle, shown in the profile menu. */
  dark?: boolean;
  toggleTheme?: () => void;
}

export function Header({
  onCheckoutCart,
  onCreateRequest,
  data,
  navigate,
  openSidebar,
  onOpenRequest,
  onOpenApprovalRequest,
  onOpenDelivery,
  onOpenConfigurationChange,
  action,
  previewAction,
  dark = false,
  toggleTheme,
  requesterDashboardSearch = false,
  navigationDestinations = [],
}: HeaderProps) {
  const { profile: accessProfile } = useAccess();
  const createRequest = useContext(CreateRequestContext);
  const sessionUser = useCurrentSessionUser();
  const sessionWorkspaces = useContext(SessionWorkspaceContext);
  const showPersonalSettings = accessProfile.pages.includes('Personal settings');
  const operational = !usesNonApproverLayout(accessProfile);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  async function signOut() {
    if (loggingOut) return;
    setLogoutError('');
    setLoggingOut(true);
    try {
      await logout();
    } catch (reason) {
      setLogoutError(reason instanceof Error ? reason.message : 'Unable to sign out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }
  const [clarificationId, setClarificationId] = useState<number | null>(null);
  const [notificationActionError, setNotificationActionError] = useState('');
  const [savedProfile, setSavedProfile] = useState(readUserProfile);
  const [failedPhoto, setFailedPhoto] = useState('');
  useEffect(() => subscribeToUserProfile(() => setSavedProfile(readUserProfile())), []);
  useEffect(() => {
    if (!showPersonalSettings) return;
    let active = true;
    request<{ username: string; full_name: string; email: string; photo_url: string }>(
      '/api/users/me/',
    )
      .then((user) => {
        if (active)
          saveUserProfile({
            username: user.username,
            fullName: user.full_name,
            email: user.email,
            photoUrl: user.photo_url || '',
          });
      })
      .catch(() => {
        /* The existing cached profile remains available while offline. */
      });
    return () => {
      active = false;
    };
  }, [showPersonalSettings]);
  const hasSavedProfile =
    showPersonalSettings && Boolean(savedProfile.fullName || savedProfile.username);
  const profileName =
    sessionUser?.name ||
    (hasSavedProfile ? getProfileDisplayName(savedProfile) : data?.profile.name || 'User');
  const profileInitials = getProfileInitials({ ...savedProfile, fullName: profileName });
  const notifications = useApiCollection<NotificationRecord>('/api/notifications/');
  const reloadNotifications = notifications.reload;
  const unreadNotifications = notifications.records.filter((item) => !item.is_read);
  const unreadCount = unreadNotifications.length;
  const seenNotificationIds = useRef<Set<number> | null>(null);
  useEffect(() => {
    prepareNotificationSound();
    const timer = window.setInterval(() => reloadNotifications(), 30_000);
    return () => window.clearInterval(timer);
  }, [reloadNotifications]);
  useEffect(() => {
    if (notifications.loading || notifications.error) return;
    const ids = new Set(notifications.records.map((item) => item.id));
    if (seenNotificationIds.current === null) {
      seenNotificationIds.current = ids;
      return;
    }
    const receivedUnreadNotification = notifications.records.some(
      (item) => !item.is_read && !seenNotificationIds.current?.has(item.id),
    );
    seenNotificationIds.current = new Set([...(seenNotificationIds.current ?? []), ...ids]);
    if (receivedUnreadNotification) playNotificationSound();
  }, [notifications.error, notifications.loading, notifications.records]);

  async function openNotification(item: NotificationRecord) {
    setNotificationsOpen(false);
    if (!item.is_read) {
      void notificationsApi
        .markRead(item.id)
        .then(() => {
          notifyNotificationsChanged();
          setNotificationActionError('');
        })
        .catch((reason: unknown) => {
          setNotificationActionError(
            reason instanceof Error ? reason.message : 'Could not mark the notification as read.',
          );
        });
    }
    const requisitionId = notificationRelatedRequisitionId(item);
    const configurationChangeId = notificationRelatedConfigurationChangeId(item);
    const auditIssueId = notificationAuditIssueId(item);
    const clarification = notificationClarificationId(item);
    if (clarification !== null) setClarificationId(clarification);
    else if (
      auditIssueId !== null &&
      accessProfile.pages.includes('Audit issues') &&
      accessProfile.id !== 'internal-auditor'
    )
      openOversightIssue(navigate, auditIssueId);
    else if (configurationChangeId !== null) {
      // Open the change where this role can decide it: Finance approves
      // category changes under Catalogue approvals, not Configuration approvals.
      if (accessProfile.pages.includes('Configuration approvals')) onOpenConfigurationChange(configurationChangeId);
      else if (accessProfile.pages.includes('Catalogue approvals')) navigate('Catalogue approvals');
      else navigate('Notifications');
    }
    else if (requisitionId !== null && notificationIsDelivery(item)) onOpenDelivery(requisitionId);
    else if (requisitionId !== null && notificationIsApprovalRequest(item))
      onOpenApprovalRequest(requisitionId);
    else if (requisitionId !== null) onOpenRequest(requisitionId);
    else if (notificationIsCatalogue(item) && accessProfile.id === 'finance')
      navigate('Catalogue approvals');
    else navigate('Notifications');
  }

  return (
    <header className="topbar reference-topbar sticky top-0 z-20">
      <button
        className="icon-button sidebar-menu-button"
        aria-label="Open navigation"
        onClick={openSidebar}
      >
        <LuMenu size={22} />
      </button>

      {requesterDashboardSearch ? (
        <div id="requester-header-search" />
      ) : (
        <NavigationSearch items={navigationDestinations} onNavigate={navigate} />
      )}
      <div className="top-actions">
        {accessProfile.capabilities.includes('createRequisition') && (
          <>
            <CatalogueCartButton
              onCheckout={onCheckoutCart ?? (() => navigate('Create Requisition'))}
            />
            <CreateRequestButton
              onClick={onCreateRequest ?? createRequest ?? (() => navigate('Create Requisition'))}
            />
          </>
        )}
        {!operational && (
          <>
            {previewAction}
            {action}
          </>
        )}
        {accessProfile.pages.includes('Messages') && (
          <button
            type="button"
            className="icon-button supplier-header-messages"
            aria-label="Messages"
            title="Messages"
            onClick={() => navigate('Messages')}
          >
            <LuMessageSquare size={21} />
          </button>
        )}
        {accessProfile.pages.includes('Notifications') && (
          <button
            type="button"
            className="icon-button notification-button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => {
              if (!notificationsOpen) notifications.reload();
              setNotificationsOpen((open) => !open);
              setProfileOpen(false);
            }}
          >
            <LuBell size={22} />

            {unreadCount > 0 && (
              <span className="header-notification-count">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        )}

        {/* Profile trigger */}
        <button
          type="button"
          className="profile"
          aria-label="Open user profile"
          aria-expanded={profileOpen}
          onClick={() => {
            setProfileOpen((open) => !open);
            setNotificationsOpen(false);
          }}
        >
          {showPersonalSettings &&
          savedProfile.photoUrl &&
          failedPhoto !== savedProfile.photoUrl ? (
            <img
              src={savedProfile.photoUrl}
              alt={profileName}
              onError={() => setFailedPhoto(savedProfile.photoUrl || '')}
            />
          ) : (
            profileInitials
          )}
        </button>

        {/* Profile dropdown */}
        {profileOpen && (
          <div
            className={`absolute right-4 top-full z-50 mt-3 w-[300px]
      max-w-[calc(100vw-24px)] rounded-xl border p-4
      shadow-2xl transition-colors duration-300
      border-line bg-panel text-content`}
          >
            {/* Upward pointer */}
            <span
              aria-hidden="true"
              className={`absolute -top-[9px] right-5 h-0 w-0
        border-x-[9px] border-x-transparent
        border-b-[9px] transition-colors duration-300
        border-b-panel`}
            />

            {/* User information */}
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center
          justify-center rounded-full text-sm font-bold
          text-white transition-colors duration-300
          bg-brand-500 dark:bg-brand-600`}
              >
                {showPersonalSettings &&
                savedProfile.photoUrl &&
                failedPhoto !== savedProfile.photoUrl ? (
                  <img
                    className="h-full w-full rounded-full object-cover"
                    src={savedProfile.photoUrl}
                    alt={profileName}
                    onError={() => setFailedPhoto(savedProfile.photoUrl || '')}
                  />
                ) : (
                  profileInitials
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-sm font-bold transition-colors duration-300
            text-content dark:text-white`}
                >
                  {profileName}
                </p>
                {!(sessionWorkspaces && sessionWorkspaces.profiles.length > 1) && (
                  <p className="truncate text-xs text-muted">{accessProfile.label}</p>
                )}
              </div>

              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setProfileOpen(false)}
                className={`self-start rounded-md p-1 transition-colors duration-300
          text-muted hover:bg-table hover:text-content`}
              >
                <LuX size={16} />
              </button>
            </div>

            {/* Divider */}
            <div
              className={`my-4 border-t transition-colors duration-300
        border-line`}
            />

            {sessionWorkspaces && sessionWorkspaces.profiles.length > 1 && (
              <label className="mb-3 grid gap-1 text-sm">
                Workspace
                <SearchableSelect
                  enableSearch={false}
                  className="rounded-control border border-line bg-panel px-2 py-2"
                  value={accessProfile.id}
                  onChange={(event) => {
                    const profile = sessionWorkspaces.profiles.find(
                      (entry) => entry.id === event.target.value,
                    );
                    if (profile) sessionWorkspaces.select(profile.id);
                    setProfileOpen(false);
                  }}
                >
                  {sessionWorkspaces.profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.label}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
            )}
            {/* Description */}
            {showPersonalSettings && (
              <>
                <p
                  className={`mb-4 text-xs leading-5 transition-colors duration-300
        text-muted`}
                >
                  View your full profile in Settings.
                </p>

                {/* View profile action */}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('Personal settings');
                  }}
                  className="flex w-full items-center justify-center gap-2
        rounded-lg bg-brand-500 px-4 py-2.5
        text-sm font-semibold text-white
        transition-colors duration-300 hover:bg-brand-600
        focus:outline-none focus:ring-2 focus:ring-brand-200"
                >
                  View profile
                  <LuArrowRight size={16} />
                </button>
              </>
            )}

            <div className="my-4 border-t border-line" />
            <div className="grid gap-1">
              {operational && previewAction}
              {toggleTheme && (
                <button
                  type="button"
                  aria-pressed={dark}
                  onClick={toggleTheme}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-content transition-colors hover:bg-table"
                >
                  {dark ? <LuSun size={17} aria-hidden="true" /> : <LuMoon size={17} aria-hidden="true" />}
                  {dark ? 'Light mode' : 'Dark mode'}
                </button>
              )}
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void signOut()}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-content transition-colors hover:bg-table disabled:opacity-60"
              >
                <LuLogOut size={17} aria-hidden="true" />
                {loggingOut ? 'Logging out…' : 'Log out'}
              </button>
              {logoutError && (
                <p role="alert" className="px-2 text-xs text-danger-text">
                  {logoutError}
                </p>
              )}
            </div>
          </div>
        )}

        {notificationsOpen && (
          <>
            <button
              type="button"
              aria-label="Close notifications"
              className="fixed inset-0 z-40 cursor-default bg-transparent"
              onClick={() => setNotificationsOpen(false)}
            />

            <section
              aria-label="Notifications"
              className="notification-popover absolute right-3 top-full z-50 mt-2 flex max-h-[min(680px,82vh)] w-[min(440px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-line bg-panel text-content shadow-xl sm:right-4"
            >
              {/* Fixed panel header */}
              <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
                <h2 className="text-lg font-semibold text-content">Notifications</h2>

                <div className="flex items-center gap-1">
                  {showPersonalSettings && (
                    <button
                      type="button"
                      aria-label="Notification settings"
                      title="Personal settings"
                      className="rounded-full p-2 text-muted transition hover:bg-table hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      onClick={() => {
                        setNotificationsOpen(false);
                        navigate('Personal settings');
                      }}
                    >
                      <LuSettings size={19} />
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label="Close notifications"
                    className="rounded-full p-2 text-muted transition hover:bg-table hover:text-content"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    <LuX size={19} />
                  </button>
                </div>
              </div>

              {/* Only the notification list scrolls */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-live="polite">
                {notificationActionError && (
                  <p
                    role="alert"
                    className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    {notificationActionError}
                  </p>
                )}
                {notifications.loading && !notifications.records.length ? (
                  <p className="px-5 py-8 text-center text-[13px] text-muted">
                    Loading notifications…
                  </p>
                ) : notifications.error && !notifications.records.length ? (
                  <p className="px-5 py-8 text-center text-[13px] text-rose-600 dark:text-rose-300">
                    Notifications are unavailable.
                  </p>
                ) : unreadNotifications.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
                    <span className="rounded-full bg-table p-4 text-accent">
                      <LuBell size={28} />
                    </span>

                    <p className="text-[14px] font-semibold text-content">You're all caught up!</p>

                    <p className="text-[13px] text-muted">No unread notifications.</p>
                  </div>
                ) : (
                  unreadNotifications.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`notification-popover-item flex w-full items-start gap-3 border-b border-line bg-panel px-5 py-4 text-left text-content transition hover:bg-table focus-visible:bg-table focus-visible:outline-none ${item.is_read ? 'opacity-75' : ''}`}
                      onClick={() => void openNotification(item)}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-table text-accent">
                        {notificationRelatedRequisitionId(item) !== null ? (
                          notificationIsDelivery(item) ? (
                            <LuTruck size={20} />
                          ) : (
                            <LuClipboardList size={20} />
                          )
                        ) : (
                          <LuClipboardList size={20} />
                        )}
                      </span>

                      <span className="min-w-0 flex-1 break-words pt-1 text-[13px] leading-5 text-content">
                        <strong className="block text-[14px] font-semibold">{item.title}</strong>
                        <span className="mt-1 block">{item.message}</span>
                        {notificationIsEmergencyApproval(item) && (
                          <span className="mt-2 block">
                            <EmergencyDueChip requiredDate={item.related_due_date} />
                          </span>
                        )}
                        <small className="mt-1 block text-[11px] text-muted">
                          {formatDateTime(item.created_at)}
                        </small>
                      </span>
                      {!item.is_read && (
                        <span
                          className="mt-2 size-2 shrink-0 rounded-full bg-brand-blue-500"
                          aria-label="Unread"
                        />
                      )}
                    </button>
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </div>
      {clarificationId !== null && (
        <ClarificationDrawer
          key={clarificationId}
          id={clarificationId}
          onClose={() => setClarificationId(null)}
        />
      )}
    </header>
  );
}
