import { useCallback, useEffect, useState } from 'react';
import { LuLock, LuPlus, LuRotateCcw, LuTrash2 } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { Badge, Button, Card, Checkbox, Dialog } from '../../design-system/index.ts';
import { AddRoleDialog, DeleteRoleDialog } from './RoleDialogs.tsx';

/** PMS's roles and permissions as GreenHill Auth stores them (/api/roles/permissions/). */
export type RoleCatalogue = {
  managed_by: 'greenhill_auth' | 'pms';
  detail?: string;
  groups?: { key: string; name: string }[];
  permissions?: { name: string; code: string; description: string; group: string }[];
  roles?: CatalogueRole[];
};

export type CatalogueRole = {
  id: number;
  name: string;
  code: string;
  description: string;
  is_active: boolean;
  permissions: string[];
  user_count: number;
  built_in: boolean;
  locked_permissions: string[];
};

const base = '/api/roles/permissions/';

function message(reason: unknown, fallback: string) {
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

/** Pick a role, tick its permissions, save. Roles can be added, and removed once their people move. */
export function RolesPermissionsPanel() {
  const [catalogue, setCatalogue] = useState<RoleCatalogue | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CatalogueRole | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const roles = catalogue?.roles ?? [];
  const selected = roles.find((role) => role.id === selectedId) ?? null;

  const select = useCallback((role: CatalogueRole | null) => {
    setSelectedId(role?.id ?? null);
    setTicked(role ? [...new Set([...role.permissions, ...role.locked_permissions])] : []);
    setError('');
  }, []);

  const load = useCallback(
    async (keep?: number | null) => {
      try {
        const value = await request<RoleCatalogue>(base);
        setLoadError('');
        setCatalogue(value);
        const list = value.roles ?? [];
        select(list.find((role) => role.id === keep) ?? list[0] ?? null);
      } catch (reason) {
        setLoadError(message(reason, 'The roles could not be loaded.'));
      }
    },
    [select],
  );

  useEffect(() => {
    let active = true;
    request<RoleCatalogue>(base)
      .then((value) => {
        if (!active) return;
        setCatalogue(value);
        select(value.roles?.[0] ?? null);
      })
      .catch((reason: unknown) => {
        if (active) setLoadError(message(reason, 'The roles could not be loaded.'));
      });
    return () => {
      active = false;
    };
  }, [select]);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(done);
    } catch (reason) {
      setError(message(reason, 'GreenHill Auth refused the change.'));
    } finally {
      setBusy(false);
    }
  }

  function toggle(name: string, on: boolean) {
    setTicked((current) => (on ? [...current, name] : current.filter((item) => item !== name)));
  }

  function savePermissions() {
    if (!selected) return;
    void run(async () => {
      await request(`${base}${selected.id}/`, {
        method: 'POST',
        body: JSON.stringify({ permissions: ticked }),
      });
      await load(selected.id);
    }, `Saved the permissions of ${selected.name}. People get them at their next sign-in check.`);
  }

  function addRole(name: string, description: string) {
    void run(async () => {
      const role = await request<{ id: number }>(base, {
        method: 'POST',
        body: JSON.stringify({ name, description, permissions: [] }),
      });
      setAdding(false);
      await load(role.id);
    }, `Added the role ${name}. Tick its permissions and save.`);
  }

  function deleteRole(role: CatalogueRole, reassignTo: string) {
    const query = reassignTo ? `?reassign_to=${encodeURIComponent(reassignTo)}` : '';
    void run(async () => {
      await request(`${base}${role.id}/${query}`, { method: 'DELETE' });
      setDeleting(null);
      await load();
    }, `Deleted the role ${role.name}.`);
  }

  function applyDefaults(reset: boolean) {
    void run(
      async () => {
        await request(`${base}sync/`, { method: 'POST', body: JSON.stringify({ reset }) });
        setConfirmReset(false);
        await load(selectedId);
      },
      reset
        ? 'Every PMS role is back to its default permissions.'
        : "Added any of PMS's default roles and permissions that were missing.",
    );
  }

  if (loadError) {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-danger-text">
          {loadError}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setLoadError('');
            void load(selectedId);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!catalogue) return <p className="text-sm text-muted">Loading roles…</p>;
  if (catalogue.managed_by !== 'greenhill_auth') {
    return <p className="text-sm text-muted">{catalogue.detail}</p>;
  }

  const groups = (catalogue.groups ?? [])
    .map((group) => ({
      ...group,
      permissions: (catalogue.permissions ?? []).filter(
        (permission) => permission.group === group.key,
      ),
    }))
    .filter((group) => group.permissions.length);
  const changed =
    selected &&
    [...ticked].sort().join('|') !==
      [...new Set([...selected.permissions, ...selected.locked_permissions])].sort().join('|');

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        PMS's roles and permissions are kept in GreenHill Auth. Its defaults are set in PMS; changes
        made here are saved in Auth and reach people at their next sign-in check.
      </p>
      {notice && (
        <p role="status" className="text-sm text-success-text">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
        <Card padding="sm" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 text-sm font-semibold">Roles</h3>
            <Button
              type="button"
              size="sm"
              iconStart={<LuPlus />}
              onClick={() => setAdding(true)}
              disabled={busy}
            >
              Add role
            </Button>
          </div>
          <ul className="m-0 list-none space-y-1 p-0" aria-label="Roles">
            {roles.map((role) => (
              <li key={role.id}>
                <button
                  type="button"
                  aria-current={role.id === selectedId ? 'true' : undefined}
                  onClick={() => select(role)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm ${
                    role.id === selectedId ? 'bg-accent-soft font-semibold' : 'hover:bg-subtle'
                  }`}
                >
                  <span>{role.name}</span>
                  <span className="text-xs text-muted">{role.user_count}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => applyDefaults(false)}
            >
              Add missing defaults
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconStart={<LuRotateCcw />}
              disabled={busy}
              onClick={() => setConfirmReset(true)}
            >
              Reset to defaults
            </Button>
          </div>
        </Card>

        {selected ? (
          <Card padding="sm" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="m-0 text-base font-semibold">
                  {selected.name} {selected.built_in && <Badge tone="neutral">PMS default</Badge>}
                  {!selected.is_active && <Badge tone="neutral">Retired</Badge>}
                </h3>
                <p className="m-0 text-sm text-muted">
                  {selected.description || selected.code} · {selected.user_count}{' '}
                  {selected.user_count === 1 ? 'person' : 'people'}
                </p>
              </div>
              <div className="flex gap-2">
                {!selected.built_in && (
                  <Button
                    type="button"
                    variant="outline"
                    iconStart={<LuTrash2 />}
                    disabled={busy}
                    onClick={() => setDeleting(selected)}
                  >
                    Delete role
                  </Button>
                )}
                <Button type="button" disabled={busy || !changed} onClick={savePermissions}>
                  Save permissions
                </Button>
              </div>
            </div>
            {groups.map((group) => (
              <fieldset key={group.key} className="space-y-2">
                <legend className="text-sm font-semibold">{group.name}</legend>
                {group.permissions.map((permission) => {
                  const locked = selected.locked_permissions.includes(permission.name);
                  return (
                    <Checkbox
                      key={permission.name}
                      checked={ticked.includes(permission.name)}
                      disabled={busy || locked}
                      onChange={(event) => toggle(permission.name, event.target.checked)}
                      label={
                        <span className="inline-flex items-center gap-1">
                          {permission.description || permission.name}
                          {locked && (
                            <LuLock
                              aria-label="Always kept by this role"
                              title="Always kept by this role"
                            />
                          )}
                        </span>
                      }
                      description={permission.name}
                    />
                  );
                })}
              </fieldset>
            ))}
          </Card>
        ) : (
          <Card padding="sm">
            <p className="m-0 text-sm text-muted">
              No roles yet. Add missing defaults to create PMS's roles.
            </p>
          </Card>
        )}
      </div>

      <AddRoleDialog
        key={adding ? 'open' : 'closed'}
        open={adding}
        busy={busy}
        onClose={() => setAdding(false)}
        onAdd={addRole}
      />

      <DeleteRoleDialog
        key={deleting?.id ?? 'none'}
        role={deleting}
        roles={roles}
        busy={busy}
        onClose={() => setDeleting(null)}
        onDelete={deleteRole}
      />

      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset to defaults?"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={busy} onClick={() => applyDefaults(true)}>
              Reset
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Every PMS default role gets exactly its default permissions again, and any changes made to
          them are lost. Roles you added keep their permissions.
        </p>
      </Dialog>
    </div>
  );
}
