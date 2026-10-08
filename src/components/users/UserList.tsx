import type { User } from '../../types';

interface UserListProps {
  users: User[];
  query?: string;
}

// Presentation stays independent of where user records are stored.
export function UserList({ users, query = '' }: UserListProps) {
  const matches = users.filter((u) =>
    `${u.name} ${u.role}`.toLowerCase().includes(query.toLowerCase()),
  );
  if (!matches.length)
    return <p role="status">{query ? 'No users match your search.' : 'No users found.'}</p>;
  return (
    <div className="user-list flex flex-col gap-2">
      {matches.map((u) => (
        <div className="user-row" key={u.id}>
          <div className={`avatar ${u.color}`}>{u.initials}</div>
          <div className="user-info">
            <strong>{u.name}</strong>
            <span>
              {u.role} · {u.email}
            </span>
          </div>
          <span className={`badge ${u.status.toLowerCase()}`}>{u.status}</span>
          <span className="time">{u.time}</span>
        </div>
      ))}
    </div>
  );
}
