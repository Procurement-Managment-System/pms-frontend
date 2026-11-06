import type { User } from '../../types';
import { DashboardEmptyState } from './DashboardEmptyState.tsx';

export function DashboardUserActivity({ users, showLastActive = true }: { users: User[]; showLastActive?: boolean }) {
  if (!users.length) return <DashboardEmptyState text="No users found." />;

  return (
    <div className="user-list flex flex-col gap-2">
      {users.map((user) => (
        <div className="user-row" key={user.id}>
          <div className={`avatar ${user.color}`}>{user.initials}</div>
          <div className="user-info">
            <strong>{user.name}</strong>
            <span>
              {user.role} · {user.email}
            </span>
          </div>
          <span className={`badge ${user.status.toLowerCase()}`}>{user.status}</span>
          {showLastActive && <span className="time">{user.time}</span>}
        </div>
      ))}
    </div>
  );
}
