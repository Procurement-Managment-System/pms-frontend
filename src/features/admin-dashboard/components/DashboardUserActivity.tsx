import type { User } from '../../../types';

export function DashboardUserActivity({ users }: { users: User[] }) {
  if (!users.length) return <p role="status">No users found.</p>;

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
          <span className="time">{user.time}</span>
        </div>
      ))}
    </div>
  );
}
