import { useEffect, useRef } from 'react';
import { LuX } from 'react-icons/lu';
import type { PMSUser, UserFormData } from '../../types/user.ts';

interface UserFormDialogProps {
  isOpen: boolean;
  user: PMSUser | null;
  onClose: () => void;
  onSave: (data: UserFormData) => void | Promise<void>;
  roles: string[];
  organizations: string[];
  error?: string;
  busy?: boolean;
}

export function UserFormDialog({
  isOpen,
  user,
  onClose,
  onSave,
  roles,
  organizations,
  error,
  busy,
}: UserFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const data: UserFormData = {
      name: String(formData.get('name')).trim(),
      email: String(formData.get('email')).trim(),
      role: String(formData.get('role')),
      organization: String(formData.get('organization')),
      status: String(formData.get('status')) as UserFormData['status'],
    };

    onSave(data);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="user-form-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed left-1/2 top-1/2 m-0 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-700 bg-[#20263A] p-0 text-white shadow-2xl backdrop:bg-black/60"
    >
      <div className="flex items-center justify-between border-b border-slate-700 px-6 py-5">
        <div>
          <h2 id="user-form-title" className="text-lg font-semibold">
            {user ? 'Edit user' : 'Create user'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {user
              ? 'Update this user’s details and access.'
              : 'Add a user to the GreenHill procurement system. Campus assignment can be added later.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
        >
          <LuX size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        {error && (
          <p role="alert" className="api-error">
            {error}
          </p>
        )}
        <div>
          <label htmlFor="user-name" className="mb-2 block text-sm text-slate-300">
            Full name
          </label>
          <input
            id="user-name"
            name="name"
            type="text"
            required
            maxLength={100}
            defaultValue={user?.name ?? ''}
            placeholder="Enter full name"
            className="w-full rounded-lg border border-slate-600 bg-[#171B2B] px-3 py-2.5 text-sm outline-none focus:border-violet-500"
          />
        </div>

        <div>
          <label htmlFor="user-email" className="mb-2 block text-sm text-slate-300">
            Email address
          </label>
          <input
            id="user-email"
            name="email"
            type="email"
            required
            maxLength={150}
            defaultValue={user?.email ?? ''}
            placeholder="name@greenhill.ac.ug"
            className="w-full rounded-lg border border-slate-600 bg-[#171B2B] px-3 py-2.5 text-sm outline-none focus:border-violet-500"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="user-role" className="mb-2 block text-sm text-slate-300">
              Role
            </label>
            <select
              id="user-role"
              name="role"
              defaultValue={user?.role ?? ''}
              className="w-full rounded-lg border border-slate-600 bg-[#171B2B] px-3 py-2.5 text-sm outline-none focus:border-violet-500"
            >
              <option value="">Not assigned</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="user-organization" className="mb-2 block text-sm text-slate-300">
              Campus / organization <span className="text-slate-400">(optional)</span>
            </label>
            <select
              id="user-organization"
              name="organization"
              defaultValue={user?.organization ?? ''}
              className="w-full rounded-lg border border-slate-600 bg-[#171B2B] px-3 py-2.5 text-sm outline-none focus:border-violet-500"
            >
              <option value="">Leave unassigned</option>
              {organizations.map((organization) => (
                <option key={organization} value={organization}>
                  {organization}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="user-status" className="mb-2 block text-sm text-slate-300">
            Status
          </label>
          <select
            id="user-status"
            name="status"
            required
            defaultValue={user?.status ?? 'Pending'}
            className="w-full rounded-lg border border-slate-600 bg-[#171B2B] px-3 py-2.5 text-sm outline-none focus:border-violet-500"
          >
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-700 pt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-600 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
          >
            {user ? 'Save changes' : 'Create user'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default UserFormDialog;
