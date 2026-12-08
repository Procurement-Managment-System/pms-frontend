import { useId, useState, type FormEvent } from 'react';
import { LuBuilding2, LuDownload, LuPencil, LuPlus } from 'react-icons/lu';
import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { ApiFeedback } from '../components/ui/ApiFeedback.tsx';
import {
  UserOrganisationAssignments,
  type UserOrganisation,
} from '../components/users/UserOrganisationAssignments.tsx';
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  IconButton,
  SearchInput,
  SearchableSelect,
} from '../design-system/index.ts';
import { useApiCollection } from '../hooks/useApiCollection.ts';

type User = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  roles: string[];
  is_active: boolean;
  status: 'active' | 'pending' | 'inactive';
};
type Role = { id: number; name: string };

const pageSize = 10;
const fieldClass = 'min-w-0 rounded-control border border-line bg-panel px-3 py-2 text-content';
const statusLabels = { active: 'Active', pending: 'Pending', inactive: 'Inactive' };

function locations(record?: UserOrganisation) {
  return (record?.assignments ?? []).map((assignment) =>
    [
      assignment.physical_campus_name,
      assignment.school_name,
      assignment.section_name,
      assignment.shop_name,
      assignment.department_name,
    ]
      .filter(Boolean)
      .join(' / '),
  );
}

export default function UsersPermissionsPage() {
  const users = useApiCollection<User>('/api/users/');
  const roles = useApiCollection<Role>('/api/roles/');
  const organisations = useApiCollection<UserOrganisation>('/api/user-organisation-assignments/');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [requestedPage, setPage] = useState(1);
  const [editing, setEditing] = useState<Partial<User> | null>(null);
  const [assignmentId, setAssignmentId] = useState<number | null>(null);
  const formId = useId();
  const query = search.trim().toLowerCase();
  const filtered = users.records.filter(
    (user) =>
      (!roleFilter || (user.roles ?? []).includes(roleFilter)) &&
      (!statusFilter || statusFilter === user.status) &&
      (!query ||
        [
          user.full_name,
          user.username,
          user.email,
          ...locations(organisations.records.find((entry) => entry.id === user.id)),
        ].some((value) => value.toLowerCase().includes(query))),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const assignmentUser = users.records.find((item) => item.id === assignmentId);
  const organisation = organisations.records.find((item) => item.id === assignmentId);

  function openAccount(user: Partial<User>) {
    users.setError('');
    setEditing({ ...user, roles: user.roles ?? [], is_active: user.is_active ?? true });
  }

  function toggleRole(name: string) {
    setEditing((draft) => {
      if (!draft) return draft;
      const selected = draft.roles ?? [];
      return {
        ...draft,
        roles: selected.includes(name)
          ? selected.filter((role) => role !== name)
          : [...selected, name],
      };
    });
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const saved = await users.save(
      { id: editing.id },
      {
        username: String(form.get('username') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        first_name: String(form.get('first_name') ?? '').trim(),
        last_name: String(form.get('last_name') ?? '').trim(),
        ...(password ? { password } : {}),
        roles: editing.roles,
        is_active: editing.is_active,
      },
    );
    if (saved) {
      setEditing(null);
      if (!editing.id) {
        organisations.reload();
        setAssignmentId(saved.id);
      }
    }
  }

  function exportCsv() {
    const rows = [
      ['Name', 'Username', 'Email', 'Roles', 'Organisation assignments', 'Status'],
      ...filtered.map((user) => [
        user.full_name,
        user.username,
        user.email,
        (user.roles ?? []).join('; '),
        locations(organisations.records.find((entry) => entry.id === user.id)).join('; '),
        statusLabels[user.status],
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'users.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <ApiFeedback {...organisations} />
      <DataTable
        label="Users"
        title="Users"
        countLabel={`${filtered.length} users`}
        rows={filtered.slice((page - 1) * pageSize, page * pageSize)}
        rowKey={(user) => user.id}
        loading={users.loading}
        error={editing ? null : users.error}
        onRetry={users.reload}
        pagination={{ page, pageCount, onPageChange: setPage }}
        minWidthClass="min-w-190"
        empty={{ title: 'No matching users' }}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              aria-label="Search users"
              value={search}
              onValueChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search users"
            />
            <SearchableSelect
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(event) => {
                setRoleFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All roles</option>
              {roles.records.map((role) => (
                <option key={role.id} value={role.name}>
                  {role.name}
                </option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SearchableSelect>
            <Button type="button" variant="outline" iconStart={<LuDownload />} onClick={exportCsv}>
              Export CSV
            </Button>
            <Button type="button" iconStart={<LuPlus />} onClick={() => openAccount({})}>
              Add user
            </Button>
          </div>
        }
        columns={[
          {
            key: 'user',
            header: 'User',
            cell: (user) => (
              <div>
                <strong>{user.full_name}</strong>
                <div className="text-muted">{user.email || user.username}</div>
              </div>
            ),
          },
          {
            key: 'roles',
            header: 'Roles',
            cell: (user) => (
              <div className="flex flex-wrap gap-1">
                {(user.roles ?? []).map((role) => (
                  <Badge key={role} tone="brand">
                    {role}
                  </Badge>
                ))}
                {!user.roles?.length && 'Unassigned'}
              </div>
            ),
          },
          {
            key: 'organisation',
            header: 'Organisation assignments',
            cell: (user) => {
              const assigned = locations(
                organisations.records.find((entry) => entry.id === user.id),
              );
              return assigned.length ? (
                <ul className="space-y-1">
                  {assigned.map((label, index) => (
                    <li key={index}>{label}</li>
                  ))}
                </ul>
              ) : (
                '—'
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            cell: (user) => (
              <Badge tone={user.is_active ? 'success' : 'neutral'}>
                {statusLabels[user.status]}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            cell: (user) => (
              <div className="flex gap-1">
                <IconButton
                  size="sm"
                  icon={<LuPencil />}
                  title="Edit user and roles"
                  aria-label={`Edit user and roles for ${user.full_name}`}
                  onClick={() => openAccount(user)}
                />
                <IconButton
                  size="sm"
                  icon={<LuBuilding2 />}
                  title="Manage organisation assignments"
                  aria-label={`Manage organisation assignments for ${user.full_name}`}
                  onClick={() => setAssignmentId(user.id)}
                />
              </div>
            ),
          },
        ]}
      />
      <Dialog
        open={editing !== null}
        onClose={() => {
          if (!users.busy) setEditing(null);
        }}
        title={editing?.id ? 'Edit user and roles' : 'Add user'}
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={users.busy}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={formId}
              disabled={users.busy || roles.loading || Boolean(roles.error)}
            >
              Save user
            </Button>
          </>
        }
      >
        {editing && (
          <form id={formId} onSubmit={saveAccount} className="space-y-4">
            <ApiFeedback {...users} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                First name
                <input className={fieldClass} name="first_name" defaultValue={editing.first_name} />
              </label>
              <label className="grid gap-1">
                Last name
                <input className={fieldClass} name="last_name" defaultValue={editing.last_name} />
              </label>
              <label className="grid gap-1">
                Username
                <input
                  className={fieldClass}
                  name="username"
                  defaultValue={editing.username}
                  required
                />
              </label>
              <label className="grid gap-1">
                Email
                <input
                  className={fieldClass}
                  name="email"
                  type="email"
                  defaultValue={editing.email}
                  required
                />
              </label>
              {!editing.id && (
                <label className="grid gap-1">
                  Password{' '}
                  <input
                    className={fieldClass}
                    name="password"
                    type="password"
                    autoComplete="new-password"
                  />
                </label>
              )}
            </div>
            <fieldset className="rounded-control border border-line p-3">
              <legend className="px-1 font-semibold">Roles</legend>
              <ApiFeedback {...roles} />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {roles.records.map((role) => (
                  <label key={role.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editing.roles?.includes(role.name) ?? false}
                      onChange={() => toggleRole(role.name)}
                    />
                    {role.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editing.is_active}
                onChange={(event) => setEditing({ ...editing, is_active: event.target.checked })}
              />
              Account active
            </label>
          </form>
        )}
      </Dialog>
      <Dialog
        open={Boolean(assignmentUser)}
        onClose={() => setAssignmentId(null)}
        size="lg"
        title={`Organisation assignments for ${assignmentUser?.full_name ?? ''}`}
      >
        {organisation ? (
          <UserOrganisationAssignments
            key={organisation.id}
            user={organisation}
            onSaved={(entry) =>
              organisations.setRecords((current) =>
                current.map((item) => (item.id === entry.id ? entry : item)),
              )
            }
          />
        ) : (
          <ApiFeedback {...organisations} />
        )}
      </Dialog>
    </div>
  );
}
