import { useId, useState, type FormEvent } from 'react';
import { Button, Checkbox, Dialog, Input, SearchableSelect } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';

/** Where accounts live: GreenHill Auth (with GreenHill sign-in) or PMS itself. */
export type UserManagement = {
  managed_by: 'greenhill_auth' | 'pms';
  roles: { id: number; name: string; description?: string }[];
  detail?: string;
};

export type UserAccountDraft = {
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

type AccountUser = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  username: string;
  roles: string[];
  is_active: boolean;
};

/** A draft for a new user, or for editing ``user``; Auth roles carry the names PMS shows. */
export function accountDraft(management: UserManagement, user?: AccountUser): UserAccountDraft {
  const names = user?.roles ?? [];
  return {
    id: user?.id,
    first_name: user?.first_name ?? '',
    last_name: user?.last_name ?? '',
    email: user?.email ?? '',
    username: user?.username ?? '',
    password: '',
    roles: names,
    role_ids: management.roles.filter((role) => names.includes(role.name)).map((role) => role.id),
    school: '',
    is_active: user?.is_active ?? true,
  };
}

/** Add or edit a user. Nothing here deletes anybody. */
export function UserAccountDialog({
  draft,
  management,
  busy,
  error,
  onError,
  onClose,
  onSave,
}: {
  draft: UserAccountDraft;
  management: UserManagement;
  busy: boolean;
  error: string;
  onError: (message: string) => void;
  onClose: () => void;
  onSave: (id: number | undefined, payload: Record<string, unknown>) => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(draft);
  const formId = useId();
  const byAuth = management.managed_by === 'greenhill_auth';
  const schools = useApiCollection<{ id: number; name: string }>('/api/requisition-lookups/schools/', byAuth);

  function toggleRole(role: { id: number; name: string }) {
    setEditing((current) =>
      byAuth
        ? { ...current, role_ids: current.role_ids.includes(role.id) ? current.role_ids.filter((id) => id !== role.id) : [...current.role_ids, role.id] }
        : { ...current, roles: current.roles.includes(role.name) ? current.roles.filter((name) => name !== role.name) : [...current.roles, role.name] },
    );
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (byAuth && !editing.role_ids.length) {
      onError('Give the person at least one PMS role.');
      return;
    }
    const names = { first_name: editing.first_name.trim(), last_name: editing.last_name.trim() };
    return onSave(
      editing.id,
      byAuth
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
          },
    );
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={editing.id ? 'Edit user and roles' : 'Add user'}
      size="lg"
      footer={
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={busy || !management.roles.length}>
            {busy ? 'Saving…' : 'Save user'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={save} className="space-y-4">
        {error && (
          <p role="alert" className="text-sm text-danger-text">
            {error}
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
            <Input required value={editing.first_name}
              onChange={(event) => setEditing({ ...editing, first_name: event.target.value })} />
          </label>
          <label className="grid gap-1">
            Last name
            <Input value={editing.last_name}
              onChange={(event) => setEditing({ ...editing, last_name: event.target.value })} />
          </label>
          {!byAuth && (
            <label className="grid gap-1">
              Username
              <Input required value={editing.username}
                onChange={(event) => setEditing({ ...editing, username: event.target.value })} />
            </label>
          )}
          <label className="grid gap-1">
            Email
            <Input type="email" required readOnly={byAuth && Boolean(editing.id)} value={editing.email}
              placeholder={byAuth ? 'name@greenhillacademy.ac.ug' : undefined}
              onChange={(event) => setEditing({ ...editing, email: event.target.value })} />
          </label>
          {!byAuth && !editing.id && (
            <label className="grid gap-1">
              Password
              <Input type="password" autoComplete="new-password" value={editing.password}
                onChange={(event) => setEditing({ ...editing, password: event.target.value })} />
            </label>
          )}
          {byAuth && (
            <label className="grid gap-1">
              School (optional)
              <SearchableSelect value={editing.school} onChange={(event) => setEditing({ ...editing, school: event.target.value })}>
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
            {management.roles.map((role) => (
              <label key={role.id} className="flex items-center gap-2">
                <Checkbox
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
            <Checkbox checked={editing.is_active} onChange={(event) => setEditing({ ...editing, is_active: event.target.checked })} />
            Account active
          </label>
        )}
      </form>
    </Dialog>
  );
}
