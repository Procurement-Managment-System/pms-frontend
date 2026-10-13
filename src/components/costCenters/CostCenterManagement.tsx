import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '@iconify/react';
import type { CostCenter, Department, User } from '../../types';
import { buildCostCenter, filterCostCenters, type CostCenterForm } from './costCenterUtils';

interface Props {
  costCenters: CostCenter[];
  departments: Department[];
  users: User[];
  campuses: string[];
  onSave: (costCenter: CostCenter) => void;
  initialCampusFilter?: string;
}

const emptyForm: CostCenterForm = {
  name: '', code: '', departmentId: '', campus: '', ownerId: '', status: 'Active',
};

export function CostCenterManagement({ costCenters, departments, users, campuses, onSave, initialCampusFilter = '' }: Props) {
  const [query, setQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [campusFilter, setCampusFilter] = useState(initialCampusFilter.toLowerCase());
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<CostCenter | null>(null);
  const [selected, setSelected] = useState<CostCenter | null>(null);
  const [form, setForm] = useState<CostCenterForm>(emptyForm);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeUsers = users.filter((user) => user.status === 'Active');
  const campusOptions = [...new Set([...campuses, ...costCenters.map((item) => item.campus)])].sort();
  const visible = filterCostCenters(costCenters, query).filter((item) =>
    (!departmentFilter || item.departmentName.toLowerCase() === departmentFilter) &&
    (!campusFilter || item.campus.toLowerCase() === campusFilter) &&
    (!statusFilter || item.status.toLowerCase() === statusFilter),
  );

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [dialogOpen]);

  function openForm(item?: CostCenter) {
    setEditing(item ?? null);
    setForm(item
      ? { name: item.name, code: item.code, departmentId: item.departmentId, campus: item.campus, ownerId: item.ownerId, status: item.status }
      : { ...emptyForm });
    setError('');
    setDialogOpen(true);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildCostCenter(form, editing, departments, users, costCenters, crypto.randomUUID());
    if (!result.costCenter) {
      setError(result.error);
      return;
    }
    onSave(result.costCenter);
    setSelected(result.costCenter);
    setDialogOpen(false);
  }

  function toggleStatus(item: CostCenter) {
    const updated = { ...item, status: item.status === 'Active' ? 'Inactive' as const : 'Active' as const };
    onSave(updated);
    setSelected(updated);
  }

  return (
    <section className="card detail-card" aria-labelledby="cost-centers-title">
      <div className="card-heading">
        <div>
          <h2 id="cost-centers-title">Cost centre directory</h2>
          <p className="mt-2">Manage cost centre codes, department links and accountable owners.</p>
        </div>
        <button className="primary-button inline-flex items-center gap-2" onClick={() => openForm()}>
          <Icon icon="solar:add-circle-outline" width={17} aria-hidden="true" /> Add cost centre
        </button>
      </div>

      <div className="cost-center-filters">
        <div className="search-box">
          <Icon icon="solar:magnifer-outline" width={18} aria-hidden="true" />
          <input aria-label="Search cost centres" placeholder="Search name, code or owner" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <select aria-label="Filter by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
          <option value="">All departments</option>
          {departments.map((department) => <option key={department.id} value={department.name.toLowerCase()}>{department.name}</option>)}
        </select>
        <select aria-label="Filter by campus" value={campusFilter} onChange={(event) => setCampusFilter(event.target.value)}>
          <option value="">All campuses</option>
          {campusOptions.map((campus) => <option key={campus} value={campus.toLowerCase()}>{campus}</option>)}
        </select>
        <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
      </div>

      {visible.length ? <div className="mt-5 overflow-x-auto">
        <table>
          <thead><tr><th>Cost centre</th><th>Department / campus</th><th>Owner</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
          <tbody>{visible.map((item) => <tr key={item.id} className={selected?.id === item.id ? 'selected-row' : ''}>
            <td><strong className="text-content">{item.name}</strong><span className="mt-1 block text-subtle">{item.code}</span></td>
            <td><strong className="font-medium text-content">{item.departmentName}</strong><span className="mt-1 block text-subtle">{item.campus}</span></td>
            <td>{item.ownerName}</td><td><span className={`badge ${item.status.toLowerCase()}`}>{item.status}</span></td>
            <td><button className="text-button" onClick={() => setSelected(item)}>Manage <span aria-hidden="true">→</span></button></td>
          </tr>)}</tbody>
        </table>
      </div> : <div className="department-empty mt-6">
        <strong>{query ? 'No matching cost centres' : 'No cost centres yet'}</strong>
        <span>{query || departmentFilter || campusFilter || statusFilter ? 'Try a different search or filter.' : 'Add a cost centre and link it to a department.'}</span>
      </div>}

      {selected && <div className="cost-center-detail mt-6">
        <div><h3 className="font-semibold">{selected.name}</h3><p>{selected.code} · {selected.departmentName} · {selected.campus} · Owner: {selected.ownerName}</p></div>
        <div className="flex flex-wrap gap-2">
          <button className="secondary-button inline-flex items-center gap-2" onClick={() => openForm(selected)}><Icon icon="solar:pen-outline" width={15} /> Edit cost centre</button>
          <button className="secondary-button" onClick={() => toggleStatus(selected)}>{selected.status === 'Active' ? 'Deactivate' : 'Activate'}</button>
        </div>
      </div>}
      <p className="mt-4 text-[12px]">Frontend preview: changes are held in memory until the cost centre API is connected.</p>

      <dialog ref={dialogRef} className="modal department-modal" aria-labelledby="cost-center-form-title" onCancel={(event) => { event.preventDefault(); setDialogOpen(false); }}>
        <form className="department-form" onSubmit={save}>
          <div className="card-heading"><h3 id="cost-center-form-title" className="text-sm font-semibold">{editing ? 'Edit cost centre' : 'Add cost centre'}</h3><button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setDialogOpen(false)}>×</button></div>
          <div className="department-fields">
            <label>Cost centre name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label>Code<input required maxLength={32} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></label>
            <label>Department<select required value={form.departmentId} onChange={(event) => setForm({ ...form, departmentId: event.target.value })}><option value="">Select a department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
            <label>Campus<select required value={form.campus} onChange={(event) => setForm({ ...form, campus: event.target.value })}><option value="">Select a campus</option>{campusOptions.map((campus) => <option key={campus} value={campus}>{campus}</option>)}</select></label>
            <label>Owner (optional)<select value={form.ownerId} onChange={(event) => setForm({ ...form, ownerId: event.target.value })}><option value="">Unassigned</option>{activeUsers.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
            {editing && <label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as CostCenter['status'] })}><option>Active</option><option>Inactive</option></select></label>}
          </div>
          {error && <p role="alert" className="mt-3">{error}</p>}
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="primary-button" type="submit" disabled={!departments.length}>Save cost centre</button></div>
        </form>
      </dialog>
    </section>
  );
}
