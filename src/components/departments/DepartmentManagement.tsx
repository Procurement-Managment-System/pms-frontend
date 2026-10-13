import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '@iconify/react';
import type { Department, User } from '../../types';
import { buildDepartment, filterDepartments } from './departmentUtils';

interface DepartmentManagementProps {
  departments: Department[];
  users: User[];
  campuses: string[];
  onSave: (department: Department) => void;
}

type DepartmentForm = Omit<Department, 'id' | 'headName'>;
const emptyDepartment: DepartmentForm = { name: '', description: '', headId: '', campus: '', status: 'Active' };

export function DepartmentManagement({ departments, users, campuses, onSave }: DepartmentManagementProps) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(emptyDepartment);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const availableUsers = users.filter((user) => user.status === 'Active');
  const visibleDepartments = filterDepartments(departments, query);

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [dialogOpen]);

  function openForm(department?: Department) {
    setEditing(department ?? null);
    setForm(department
      ? { name: department.name, description: department.description, headId: department.headId, campus: department.campus, status: department.status }
      : { ...emptyDepartment });
    setError('');
    setDialogOpen(true);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildDepartment(form, editing, users, campuses, crypto.randomUUID());
    if (!result.department) {
      setError(result.error);
      return;
    }
    onSave(result.department);
    setEditing(null);
    setForm({ ...emptyDepartment });
    setError('');
    setDialogOpen(false);
  }

  return (
    <section className="card detail-card" aria-labelledby="departments-title">
      <div className="card-heading">
        <div>
          <h2 id="departments-title">Departments</h2>
          <p className="mt-2">Create departments and assign an active user as department head.</p>
        </div>
        <button className="primary-button inline-flex items-center gap-2" onClick={() => openForm()}>
          <Icon icon="solar:add-circle-outline" width={17} aria-hidden="true" /> Add department
        </button>
      </div>

      <dialog ref={dialogRef} className="modal department-modal" aria-labelledby="department-form-title"
        onCancel={(event) => { event.preventDefault(); setDialogOpen(false); }}>
      <form className="department-form" onSubmit={save}>
        <div className="card-heading">
          <h3 id="department-form-title" className="text-sm font-semibold">{editing ? 'Edit department' : 'Add department'}</h3>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setDialogOpen(false)}>×</button>
        </div>
        <div className="department-fields">
          <label>
            Department name
            <input id="department-name" required maxLength={120} value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label>
            Department head
            <select required value={form.headId} onChange={(event) => setForm({ ...form, headId: event.target.value })}>
              <option value="">Select an active user</option>
              {availableUsers.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}
            </select>
          </label>
          <label>
            Campus
            <select required value={form.campus} onChange={(event) => setForm({ ...form, campus: event.target.value })}>
              <option value="">Select a campus</option>
              {campuses.map((campus) => <option key={campus} value={campus}>{campus}</option>)}
            </select>
          </label>
          <label className="department-description">
            Description
            <textarea maxLength={500} rows={2} value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </label>
          {editing && <label>
            Status
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Department['status'] })}>
              <option>Active</option><option>Inactive</option>
            </select>
          </label>}
        </div>
        {!availableUsers.length && <p role="alert" className="mt-3">No active users are available to assign as a department head.</p>}
        {error && <p role="alert" className="mt-3">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="secondary-button" onClick={() => setDialogOpen(false)}>Cancel</button>
          <button className="primary-button" type="submit" disabled={!availableUsers.length}>Save department</button>
        </div>
      </form>
      </dialog>

      <div className="search-box mt-6">
        <Icon icon="solar:magnifer-outline" width={18} aria-hidden="true" />
        <input aria-label="Search departments" placeholder="Search departments or department heads..." value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      {visibleDepartments.length ? (
        <div className="mt-5 overflow-x-auto">
          <table>
          <thead><tr><th>Department</th><th>Campus</th><th>Department head</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{visibleDepartments.map((department) => <tr key={department.id}>
              <td><strong className="text-content">{department.name}</strong>{department.description && <span className="mt-1 block max-w-md whitespace-normal text-subtle">{department.description}</span>}</td>
              <td>{department.campus}</td>
              <td>{department.headName}</td>
              <td><span className={`badge ${department.status.toLowerCase()}`}>{department.status}</span></td>
              <td><button className="text-button" onClick={() => openForm(department)}><Icon icon="solar:pen-outline" width={15} aria-hidden="true" /> Edit</button></td>
            </tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="department-empty mt-6">
          <Icon icon="solar:buildings-2-outline" width={27} aria-hidden="true" />
          <strong>{query ? 'No matching departments' : 'No departments yet'}</strong>
          <span>{query ? 'Try a different search.' : 'Add a department and assign its responsible user.'}</span>
        </div>
      )}
      <p className="mt-4 text-[12px]">Frontend preview: changes are held in memory until the department API is connected.</p>
    </section>
  );
}
