import { useEffect, useId, useState, type FormEvent } from 'react';
import { LuBuilding2, LuDownload, LuPencil, LuPlus } from 'react-icons/lu';
import { request } from '../api/client.ts';
import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { ApiFeedback } from '../components/ui/ApiFeedback.tsx';
import {
  UserOrganisationAssignments,
  type UserOrganisation,
} from '../components/users/UserOrganisationAssignments.tsx';
import { organisationLocations } from '../utils/organisationLocations.ts';
import {
  Badge,
  Button,
  Checkbox,
  DataTable,
  Dialog,
  IconButton,
  Input,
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
/** Where accounts live: GreenHill Auth (with GreenHill sign-in) or PMS itself. */
type Management = {
  managed_by: 'greenhill_auth' | 'pms';
  roles: { id: number; name: string; description?: string }[];
  detail?: string;
};
type Draft = {
  id?: number;
  first_name: string;
  last_name: string;
  email: string;
  username: string;
  password: string;
  /** PMS role names (accounts managed in PMS). */
  roles: string[];
  /** GreenHill Auth role ids (accounts managed in Auth). */
  role_ids: number[];
  school: string;
  is_active: boolean;
};
type SchoolOption = { id: number; name: string };
const pageSize = 20;
const statusLabels = { active: 'Active', pending: 'Pending', inactive: 'Inactive' };

export default function UsersPermissionsPage() {
  const users = useApiCollection<User>('/api/users/');
  const organisations = useApiCollection<UserOrganisation>('/api/user-organisation-assignments/');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [requestedPage, setPage] = useState(1);
  const [assignmentId, setAssignmentId] = useState<number | null>(null);
  const [management, setManagement] = useState<Management | null>(null);
  const [managementError, setManagementError] = useState('');
  const [editing, setEditing] = useState<Draft | null>(null);
  const formId = useId();
  const byAuth = management?.managed_by === 'greenhill_auth';
  const schools = useApiCollection<SchoolOption>('/api/requisition-lookups/schools/', byAuth);
  useEffect(() => {
    let active = true;
    request<Management>('/api/users/management/')
      .then((value) => {
        if (!active) return;
        const roles = Array.isArray(value?.roles) ? value.roles : [];
        setManagement({ managed_by: value?.managed_by === 'greenhill_auth' ? 'greenhill_auth' : 'pms', roles });
        setManagementError(value?.detail ?? '');
      })
      .catch((reason: unknown) => {
        if (active) setManagementError(reason instanceof Error ? reason.message : 'The roles could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, []);
  const query = search.trim().toLowerCase();
  const roles = [...new Set(users.records.flatMap((user) => user.roles ?? []))].sort();
  const filtered = users.records.filter(
    (user) =>
      (!roleFilter || (user.roles ?? []).includes(roleFilter)) &&
      (!statusFilter || statusFilter === user.status) &&
      (!query ||
        [
          user.full_name,
          user.username,
          user.email,
          ...organisationLocations(organisations.records.find((entry) => entry.id === user.id)),
        ].some((value) => value.toLowerCase().includes(query))),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const assignmentUser = users.records.find((item) => item.id === assignmentId);
  const organisation = organisations.records.find((item) => item.id === assignmentId);

  function openAccount(user?: User) {
    users.setError('');
    const names = user?.roles ?? [];
    setEditing({
      id: user?.id,
      first_name: user?.first_name ?? '',
      last_name: user?.last_name ?? '',
      email: user?.email ?? '',
      username: user?.username ?? '',
      password: '',
      roles: names,
      // Auth roles carry the same names PMS shows for them.
      role_ids: (management?.roles ?? []).filter((role) => names.includes(role.name)).map((role) => role.id),
      school: '',
      is_active: user?.is_active ?? true,
    });
  }

  function toggleRole(role: { id: number; name: string }) {
    setEditing((draft) => {
      if (!draft) return draft;
      return byAuth
        ? { ...draft, role_ids: draft.role_ids.includes(role.id) ? draft.role_ids.filter((id) => id !== role.id) : [...draft.role_ids, role.id] }
        : { ...draft, roles: draft.roles.includes(role.name) ? draft.roles.filter((name) => name !== role.name) : [...draft.roles, role.name] };
    });
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    if (byAuth && !editing.role_ids.length) {
      users.setError('Give the person at least one PMS role.');
      return;
    }
    const names = { first_name: editing.first_name.trim(), last_name: editing.last_name.trim() };
    const payload = byAuth
      ? {
          ...names,
          ...(editing.id ? {} : { email: editing.email.trim() }),
          role_ids: editing.role_ids,
          school: editing.school ? Number(editing.school) : null,
        }
      : {
          ...names,
          username: editing.username.trim(),
          email: editing.email.trim(),
          ...(editing.password ? { password: editing.password } : {}),
          roles: editing.roles,
          is_active: editing.is_active,
        };
    const saved = await users.save({ id: editing.id }, payload);
    if (saved) {
      setEditing(null);
      organisations.reload();
      if (!editing.id) setAssignmentId(saved.id);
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
        organisationLocations(organisations.records.find((entry) => entry.id === user.id)).join('; '),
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
      <p className="text-sm text-muted">
        {byAuth
          ? 'Accounts live in GreenHill Auth: people you add or edit here are saved there with their PMS roles, and sign in with their GreenHill Google account. Roles in other systems are not changed. Users cannot be deleted.'
          : 'Add and edit PMS accounts and their roles here. Users cannot be deleted; switch an account off instead.'}
      </p>
      {managementError && (
        <p role="alert" className="text-sm text-danger-text">
          {managementError}
        </p>
      )}
      <DataTable
        label="Staff directory"
        title="Staff directory"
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
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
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
            <Button type="button" iconStart={<LuPlus />} disabled={!management} onClick={() => openAccount()}>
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
              <div className="flex flex-wrap justify-center gap-1">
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
              const assigned = organisationLocations(
                organisations.records.find((entry) => entry.id === user.id),
              );
              return assigned.length ? (
                <ul className="m-0 list-none space-y-1 p-0">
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
              <div className="flex justify-center gap-1">
                <IconButton
                  size="sm"
                  icon={<LuPencil />}
                  title="Edit user and roles"
                  aria-label={`Edit user and roles for ${user.full_name}`}
                  disabled={!management}
                  onClick={() => openAccount(user)}
                />
                <IconButton
                  size="sm"
                  icon={<LuBuilding2 />}
                  title="Manage PMS assignments"
                  aria-label={`Manage PMS assignments for ${user.full_name}`}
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
            <Button type="button" variant="outline" disabled={users.busy} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={users.busy || !management?.roles.length}>
              {users.busy ? 'Saving…' : 'Save user'}
            </Button>
          </>
        }
      >
        {editing && (
          <form id={formId} onSubmit={saveAccount} className="space-y-4">
            {users.error && (
              <p role="alert" className="text-sm text-danger-text">
                {users.error}
              </p>
            )}
            {byAuth && (
              <p className="m-0 text-sm text-muted">
                Saved in GreenHill Auth. The person signs in with their GreenHill Google account; no password is set here.
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                First name
                <Input
                  required
                  value={editing.first_name}
                  onChange={(event) => setEditing({ ...editing, first_name: event.target.value })}
                />
              </label>
              <label className="grid gap-1">
                Last name
                <Input
                  value={editing.last_name}
                  onChange={(event) => setEditing({ ...editing, last_name: event.target.value })}
                />
              </label>
              {!byAuth && (
                <label className="grid gap-1">
                  Username
                  <Input
                    required
                    value={editing.username}
                    onChange={(event) => setEditing({ ...editing, username: event.target.value })}
                  />
                </label>
              )}
              <label className="grid gap-1">
                Email
                <Input
                  type="email"
                  required
                  readOnly={byAuth && Boolean(editing.id)}
                  value={editing.email}
                  placeholder={byAuth ? 'name@greenhillacademy.ac.ug' : undefined}
                  onChange={(event) => setEditing({ ...editing, email: event.target.value })}
                />
              </label>
              {!byAuth && !editing.id && (
                <label className="grid gap-1">
                  Password
                  <Input
                    type="password"
                    autoComplete="new-password"
                    value={editing.password}
                    onChange={(event) => setEditing({ ...editing, password: event.target.value })}
                  />
                </label>
              )}
              {byAuth && (
                <label className="grid gap-1">
                  School (optional)
                  <SearchableSelect
                    value={editing.school}
                    onChange={(event) => setEditing({ ...editing, school: event.target.value })}
                  >
                    <option value="">{editing.id ? 'Keep current schools' : 'No school yet'}</option>
                    {schools.records.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </label>
              )}
            </div>
            <fieldset className="rounded-control border border-line p-3">
              <legend className="px-1 font-semibold">{byAuth ? 'PMS roles' : 'Roles'}</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(management?.roles ?? []).map((role) => (
                  <label key={role.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={byAuth ? editing.role_ids.includes(role.id) : editing.roles.includes(role.name)}
                      onChange={() => toggleRole(role)}
                    />
                    {role.name}
                  </label>
                ))}
              </div>
            </fieldset>
            {!byAuth && (
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={editing.is_active}
                  onChange={(event) => setEditing({ ...editing, is_active: event.target.checked })}
                />
                Account active
              </label>
            )}
          </form>
        )}
      </Dialog>
      <Dialog
        open={Boolean(assignmentUser)}
        onClose={() => setAssignmentId(null)}
        size="lg"
        title={`PMS assignments for ${assignmentUser?.full_name ?? ''}`}
      >
        {organisation ? (
          <UserOrganisationAssignments
            key={organisation.id}
            user={organisation}
            reviewerEligible={Boolean(assignmentUser?.roles?.includes('Reviewer'))}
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
