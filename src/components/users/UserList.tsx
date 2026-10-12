import {
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  UserRound,
  UserX,
} from 'lucide-react';
import { useState } from 'react';
import type { PMSUser } from '../../types/user';

interface UserListProps {
  users: PMSUser[];
  selectedIds: string[];
  onToggleUser: (id: string) => void;
  onToggleAll: () => void;
  onEdit: (user: PMSUser) => void;
  onToggleStatus: (user: PMSUser) => void;
}

function StatusBadge({ status }: { status: PMSUser['status'] }) {
  const styles: Record<PMSUser['status'], string> = {
    Active: 'bg-emerald-500/10 text-emerald-400',
    Pending: 'bg-amber-500/10 text-amber-400',
    Suspended: 'bg-rose-500/10 text-rose-400',
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      <span className="mr-1.5">●</span>
      {status}
    </span>
  );
}

export function UserList({
  users,
  selectedIds,
  onToggleUser,
  onToggleAll,
  onEdit,
  onToggleStatus,
}: UserListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const allSelected =
    users.length > 0 && users.every((user) => selectedIds.includes(user.id));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[850px] text-left">
        <thead className="border-b border-slate-700 bg-[#20263A]">
          <tr className="text-xs uppercase tracking-wide text-slate-400">
            <th className="px-5 py-4">
              <input
                type="checkbox"
                aria-label="Select all users on this page"
                checked={allSelected}
                onChange={onToggleAll}
                className="accent-violet-500"
              />
            </th>
            <th className="px-4 py-4 font-medium">User</th>
            <th className="px-4 py-4 font-medium">Role</th>
            <th className="px-4 py-4 font-medium">Organization</th>
            <th className="px-4 py-4 font-medium">Last active</th>
            <th className="px-4 py-4 font-medium">Status</th>
            <th className="px-4 py-4 font-medium">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-700/70">
          {users.map((user) => {
            const initials = user.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <tr
                key={user.id}
                className="transition hover:bg-white/[0.025]"
              >
                <td className="px-5 py-4">
                  <input
                    type="checkbox"
                    aria-label={`Select ${user.name}`}
                    checked={selectedIds.includes(user.id)}
                    onChange={() => onToggleUser(user.id)}
                    className="accent-violet-500"
                  />
                </td>

                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-xs font-semibold text-violet-300">
                      {initials}
                    </div>
                    <div>
                      <p className="whitespace-nowrap text-sm font-medium text-white">
                        {user.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-4 text-sm text-slate-300">
                  {user.role}
                </td>

                <td className="px-4 py-4 text-sm text-slate-300">
                  {user.organization}
                </td>

                <td className="px-4 py-4 text-sm text-slate-400">
                  {user.lastActive}
                </td>

                <td className="px-4 py-4">
                  <StatusBadge status={user.status} />
                </td>

                <td className="relative px-4 py-4">
                  <button
                    type="button"
                    aria-label={`Actions for ${user.name}`}
                    aria-expanded={openMenuId === user.id}
                    onClick={() =>
                      setOpenMenuId((current) =>
                        current === user.id ? null : user.id,
                      )
                    }
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
                  >
                    <MoreHorizontal size={19} />
                  </button>

                  {openMenuId === user.id && (
                    <div className="absolute right-6 top-12 z-20 w-44 rounded-xl border border-slate-700 bg-[#20263A] p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          onEdit(user);
                          setOpenMenuId(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700"
                      >
                        <Pencil size={15} />
                        Edit user
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onToggleStatus(user);
                          setOpenMenuId(null);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700"
                      >
                        {user.status === 'Suspended' ? (
                          <ShieldCheck size={15} />
                        ) : (
                          <UserX size={15} />
                        )}
                        {user.status === 'Suspended'
                          ? 'Reactivate user'
                          : 'Suspend user'}
                      </button>

                      <div className="my-1 border-t border-slate-700" />

                      <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400">
                        <UserRound size={14} />
                        ID: {user.id}
                      </div>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}

          {users.length === 0 && (
            <tr>
              <td
                colSpan={7}
                className="px-6 py-14 text-center text-sm text-slate-400"
              >
                No users match your search or filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}