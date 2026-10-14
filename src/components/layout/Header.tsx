import { useState } from 'react';
import { LuArrowRight, LuBell, LuMenu } from 'react-icons/lu';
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
    <header className="topbar sticky top-0 z-20">
      <button
        className="icon-button sm:hidden"
        aria-label="Open navigation"
        onClick={() => openSidebar()}
      >
        <LuMenu size={22} />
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
          <LuBell size={22} />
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

          <div className="max-h-80 overflow-y-auto">
            {!data ? (
              <p>Notifications are unavailable.</p>
            ) : data.notifications.length ? (
              data.notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="block w-full cursor-pointer border-b border-line px-3 py-3 text-left text-sm transition hover:bg-panel"
                  onClick={() => {
                    setNotifications(false);

                    // Destination navigation will be added
                    // after we confirm the notification data.
                  }}
                >
                  {item.message}
                </button>
              ))
            ) : (
              <p>No notifications.</p>
            )}
          </div>

          <button
            className="text-button"
            onClick={() => {
              navigate('Notifications');
              setNotifications(false);
            }}
          >
            View notifications <LuArrowRight size={14} />
          </button>
        </div>
      )}
    </header>
  );
}
