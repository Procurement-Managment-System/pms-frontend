import { useEffect, useRef, useState } from 'react';
import { LuX } from 'react-icons/lu';
import type { User, Role } from '../../types';
import { SearchableSelect } from '../../design-system/ui/index.ts';

interface AssignRoleDialogProps {
  users: User[];
  roles: Role[];
  onClose: () => void;
  onAssign: (userId: string, roleId: string) => Promise<void>;
}

export function AssignRoleDialog({ users, roles, onClose, onAssign }: AssignRoleDialogProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Native dialogs provide focus trapping, Escape handling, and focus restoration.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="assign-title"
      className="modal"
      onCancel={(event) => {
        if (saving) event.preventDefault();
        else onClose();
      }}
      onClick={(e) => {
        if (!saving && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card-heading">
        <h2 id="assign-title">Assign a role</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          disabled={saving}
          onClick={onClose}
        >
          <LuX size={21} />
        </button>
      </div>
      <p>Update a user's role in your workspace.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setSaving(true);
          setError('');
          try {
            await onAssign(String(data.get('user')), String(data.get('role')));
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Role assignment failed.');
          } finally {
            setSaving(false);
          }
        }}
      >
        <label>
          User
          <SearchableSelect name="user" required disabled={saving}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          Role
          <SearchableSelect name="role" required disabled={saving}>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" disabled={saving} className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-button disabled:opacity-50"
            disabled={saving || !users.length || !roles.length}
            type="submit"
          >
            {saving ? 'Saving...' : 'Assign role'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
