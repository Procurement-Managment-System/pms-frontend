import { useState } from 'react';
import { Icon } from '@iconify/react';
import type { DashboardData, Navigate } from '../../types';

interface HeaderProps {
  data: DashboardData | null;
  workspaceId: string;
  onWorkspaceChange: (id: string) => void;
  navigate: Navigate;
  openSidebar: () => void;
}

export function Header({
  data,
  workspaceId,
  onWorkspaceChange,
  navigate,
  openSidebar,
}: HeaderProps) {
  const [notifications, setNotifications] = useState(false);
  return (
    <header className="topbar">
      <button
        className="icon-button sm:hidden"
        aria-label="Open navigation"
        onClick={() => openSidebar()}
      >
        <Icon icon="solar:hamburger-menu-outline" width={22} />
      </button>
      <span>
        {data?.workspaces.find((item) => item.id === (workspaceId || data.currentWorkspaceId))
          ?.name || 'Administration'}{' '}
        / Administration
      </span>
      <select
        aria-label="Choose workspace"
        value={workspaceId || data?.currentWorkspaceId || ''}
        disabled={!data}
        onChange={(event) => onWorkspaceChange(event.target.value)}
      >
        <option value="" disabled>
          Choose workspace
        </option>
        {data?.workspaces.map((item) => (
          <option value={item.id} key={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <div className="top-actions">
        <button
          className="icon-button notification-button"
          aria-label="Notifications"
          onClick={() => setNotifications(!notifications)}
        >
          <Icon icon="solar:bell-outline" width={22} />
          {!!data?.notifications.length && <i />}
        </button>
        <button
          className="profile"
          aria-label="Account settings"
          onClick={() => navigate('Personal settings')}
        >
          {data?.profile.initials || '?'}
        </button>
      </div>
      {notifications && (
        <div className="notification-panel">
          <strong>Notifications</strong>
          {!data ? (
            <p>Notifications are unavailable.</p>
          ) : data.notifications.length ? (
            data.notifications.map((item) => <p key={item.id}>{item.message}</p>)
          ) : (
            <p>No notifications.</p>
          )}
          <button
            className="text-button"
            onClick={() => {
              navigate('Notifications');
              setNotifications(false);
            }}
          >
            View notifications <Icon icon="solar:arrow-right-outline" width={14} />
          </button>
        </div>
      )}
    </header>
  );
}
