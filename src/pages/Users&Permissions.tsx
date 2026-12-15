import { useState } from 'react';
import { LuBuilding2, LuDownload } from 'react-icons/lu';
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
        Staff accounts, roles, and school assignments are managed in GreenHill Auth. This directory shows
        the values PMS has synced. PMS-only shop and reviewer settings remain available under each user.
      </p>
      <DataTable
        label="Staff directory"
        title="Staff directory"
        countLabel={`${filtered.length} users`}
        rows={filtered.slice((page - 1) * pageSize, page * pageSize)}
        rowKey={(user) => user.id}
        loading={users.loading}
        error={users.error}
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
            header: 'PMS settings',
            cell: (user) => (
              <IconButton
                size="sm"
                icon={<LuBuilding2 />}
                title="Manage PMS assignments"
                aria-label={`Manage PMS assignments for ${user.full_name}`}
                onClick={() => setAssignmentId(user.id)}
              />
            ),
          },
        ]}
      />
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
