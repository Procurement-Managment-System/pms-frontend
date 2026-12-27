import { useState, type FormEvent } from 'react';
import { Button, Dialog, FormField, Input, SearchableSelect } from '../../design-system/index.ts';
import type { CatalogueRole } from './RolesPermissionsPanel.tsx';

/** Name and describe a new PMS role; its permissions are ticked afterwards. */
export function AddRoleDialog({
  open,
  busy,
  onClose,
  onAdd,
}: {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onAdd: (name: string, description: string) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) onAdd(name.trim(), description.trim());
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add a role"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="add-role-form" disabled={busy || !name.trim()}>
            Add role
          </Button>
        </>
      }
    >
      <form id="add-role-form" className="space-y-3" onSubmit={submit}>
        <FormField label="Name" required>
          <Input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </FormField>
        <FormField label="Description">
          <Input
            value={description}
            maxLength={500}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormField>
      </form>
    </Dialog>
  );
}

/** Delete ``role``; the people who hold it move to another role first. */
export function DeleteRoleDialog({
  role,
  roles,
  busy,
  onClose,
  onDelete,
}: {
  role: CatalogueRole | null;
  roles: CatalogueRole[];
  busy: boolean;
  onClose: () => void;
  onDelete: (role: CatalogueRole, reassignTo: string) => void;
}) {
  const [reassignTo, setReassignTo] = useState('');
  const people = role?.user_count ?? 0;

  return (
    <Dialog
      open={Boolean(role)}
      onClose={onClose}
      title={`Delete ${role?.name ?? 'role'}`}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy || !role || Boolean(people && !reassignTo)}
            onClick={() => role && onDelete(role, people ? reassignTo : '')}
          >
            Delete role
          </Button>
        </>
      }
    >
      {role && people ? (
        <FormField label={`Move its ${people} ${people === 1 ? 'person' : 'people'} to`} required>
          <SearchableSelect
            aria-label="Move people to role"
            value={reassignTo}
            onChange={(event) => setReassignTo(event.target.value)}
          >
            <option value="">Choose a role</option>
            {roles
              .filter((other) => other.id !== role.id && other.is_active)
              .map((other) => (
                <option key={other.id} value={String(other.id)}>
                  {other.name}
                </option>
              ))}
          </SearchableSelect>
        </FormField>
      ) : (
        <p className="text-sm">Nobody holds this role. It will be removed from GreenHill Auth.</p>
      )}
    </Dialog>
  );
}
