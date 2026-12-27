import { useEffect, useState } from 'react';
import { hasPermission, PMS_PERMISSIONS } from '../access/permissions.ts';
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
  DataTable,
  Dialog,
  IconButton,
  PageHeader,
  SearchInput,
  SearchableSelect,
  Tabs,
} from '../design-system/index.ts';
import { RolesPermissionsPanel } from '../components/users/RolesPermissionsPanel.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import {
  UserAccountDialog,
  accountDraft,
  type UserAccountDraft,
  type UserManagement,
} from '../components/users/UserAccountDialog.tsx';

type User = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  roles: string[];
  /** The PMS permissions the roles amount to. */
  permissions?: string[];
  is_active: boolean;
  status: 'active' | 'pending' | 'inactive';
};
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
  const [management, setManagement] = useState<UserManagement | null>(null);
  const [managementError, setManagementError] = useState('');
  const [editing, setEditing] = useState<UserAccountDraft | null>(null);
  const [tab, setTab] = useState('users');
  const byAuth = management?.managed_by === 'greenhill_auth';
  useEffect(() => {
    let active = true;
    request<UserManagement>('/api/users/management/')
      .then((value) => {
        if (!active) return;
        const roles = Array.isArray(value?.roles) ? value.roles : [];
        setManagement({
          managed_by: value?.managed_by === 'greenhill_auth' ? 'greenhill_auth' : 'pms',
          roles,
        });
        setManagementError(value?.detail ?? '');
      })
      .catch((reason: unknown) => {
        if (active)
          setManagementError(
            reason instanceof Error ? reason.message : 'The roles could not be loaded.',
          );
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
    if (!management) return;
    users.setError('');
    setEditing(accountDraft(management, user));
  }

  async function saveAccount(id: number | undefined, payload: Record<string, unknown>) {
    const saved = await users.save({ id }, payload);
    if (saved) {
      setEditing(null);
      organisations.reload();
      if (!id) setAssignmentId(saved.id);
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
        organisationLocations(organisations.records.find((entry) => entry.id === user.id)).join(
          '; ',
        ),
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

  const usersTab = (
    <div className="space-y-4">
      <PageHeader title="Users & Permissions" />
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
            <Button
              type="button"
              iconStart={<LuPlus />}
              disabled={!management}
              onClick={() => openAccount()}
            >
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
      {editing && management && (
        <UserAccountDialog
          key={editing.id ?? 'new'}
          draft={editing}
          management={management}
          busy={users.busy}
          error={users.error}
          onError={users.setError}
          onClose={() => setEditing(null)}
          onSave={saveAccount}
        />
      )}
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
            reviewerEligible={hasPermission(assignmentUser, PMS_PERMISSIONS.review)}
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

  return (
    <Tabs
      label="Users and permissions"
      value={tab}
      onValueChange={setTab}
      items={[
        { value: 'users', label: 'Users', content: usersTab },
        { value: 'roles', label: 'Roles & permissions', content: <RolesPermissionsPanel /> },
      ]}
    />
  );
}
