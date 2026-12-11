import { adminConfigurationApi } from '../../../api/settings/systemSettings.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LuCirclePlus } from 'react-icons/lu';
import type { CostCenter, Department, User } from '../../../types';
import {
  buildCostCenter,
  filterCostCenters,
  type CostCenterForm,
} from '../../../utils/costCenterUtils.ts';
import { SearchInput, SearchableSelect } from '../../../design-system/ui/index.ts';

interface Props {
  costCenters: CostCenter[];
  departments: Department[];
  users: User[];
  campuses: string[];
  onSave: (costCenter: CostCenter) => void | Promise<void>;
  initialCampusFilter?: string;
}

const emptyForm: CostCenterForm = {
  name: '',
  code: '',
  departmentId: '',
  campus: '',
  description: '',
  ownerId: '',
  status: 'Active',
};
const pageSizes = [5, 10, 20];

export function CostCenterManagement({
  costCenters,
  departments,
  users,
  campuses,
  onSave,
  initialCampusFilter = '',
}: Props) {
  const [query, setQuery] = useState('');
  const [campusFilter, setCampusFilter] = useState(initialCampusFilter.toLowerCase());
  const [statusFilter, setStatusFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(costCenters[0]?.id ?? '');
  const [editing, setEditing] = useState<CostCenter | null>(null);
  const [form, setForm] = useState<CostCenterForm>(emptyForm);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeUsers = users.filter((user) => user.status === 'Active');
  const campusOptions = [
    ...new Set([...campuses, ...costCenters.map((item) => item.campus)]),
  ].sort();

  const filtered = useMemo(
    () =>
      filterCostCenters(costCenters, query).filter(
        (item) =>
          (!campusFilter || item.campus.toLowerCase() === campusFilter) &&
          (!statusFilter || item.status.toLowerCase() === statusFilter) &&
          (!unassignedOnly || !item.ownerId || item.ownerName === 'Unassigned'),
      ),
    [costCenters, query, campusFilter, statusFilter, unassignedOnly],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const selected = costCenters.find((item) => item.id === selectedId) ?? costCenters[0];
  const activeCount = costCenters.filter((item) => item.status === 'Active').length;
  const inactiveCount = costCenters.length - activeCount;
  const unassignedCount = costCenters.filter(
    (item) => item.status === 'Active' && (!item.ownerId || item.ownerName === 'Unassigned'),
  ).length;
  const activeShare = costCenters.length ? (activeCount / costCenters.length) * 100 : 0;

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [dialogOpen]);

  async function openForm(item?: CostCenter) {
    let generatedCode = '';
    try {
      if (!item) generatedCode = (await adminConfigurationApi.reserveCode('costcenter')).code;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not generate a code.');
      return;
    }
    setEditing(item ?? null);
    setForm(
      item
        ? {
            name: item.name,
            code: item.code,
            departmentId: item.departmentId,
            campus: item.campus,
            description: item.description ?? '',
            ownerId: item.ownerId,
            status: item.status,
          }
        : {
            ...emptyForm,
            code: generatedCode,
            campus: initialCampusFilter,
            departmentId:
              departments.find(
                (department) =>
                  department.campus.toLowerCase() === initialCampusFilter.toLowerCase(),
              )?.id ?? '',
          },
    );
    setError('');
    setDialogOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildCostCenter(
      form,
      editing,
      departments,
      users,
      costCenters,
      crypto.randomUUID(),
    );
    if (!result.costCenter) {
      setError(result.error);
      return;
    }

    try {
      await onSave(result.costCenter);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Save failed.');
      return;
    }
    setSelectedId(result.costCenter.id);
    setDialogOpen(false);
  }

  async function toggleStatus(item: CostCenter) {
    const updated = {
      ...item,
      status: item.status === 'Active' ? ('Inactive' as const) : ('Active' as const),
    };
    try {
      await onSave(updated);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Save failed.');
      return;
    }
    setSelectedId(updated.id);
  }

  return (
    <div className="cost-centre-management">
      {error && (
        <p role="alert" className="api-error">
          {error}
        </p>
      )}
      <div className="cost-centre-workspace">
        <section className="card cost-centre-directory" aria-labelledby="cost-centers-title">
          <div className="card-heading">
            <div>
              <h2 id="cost-centers-title">Cost centre directory</h2>
              <p>Select a record to manage its links, ownership and status.</p>
            </div>
            <button
              className="primary-button inline-flex items-center gap-2"
              onClick={() => openForm()}
            >
              <LuCirclePlus size={17} aria-hidden="true" /> Add cost centre
            </button>
          </div>

          <div className="cost-centre-filters">
            <div className="min-w-0"><SearchInput value={query} onValueChange={(value) => {
                  setQuery(value);
                  setPage(0);
                }} placeholder="Search name, code or owner" aria-label="Search cost centre, code or owner" /></div>
            <SearchableSelect
              aria-label="Filter cost centres by campus"
              value={campusFilter}
              onChange={(event) => {
                setCampusFilter(event.target.value);
                setPage(0);
                setUnassignedOnly(false);
              }}
            >
              <option value="">All campuses</option>
              {campusOptions.map((campus) => (
                <option key={campus} value={campus.toLowerCase()}>
                  {campus}
                </option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              aria-label="Filter cost centres by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(0);
                setUnassignedOnly(false);
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SearchableSelect>
          </div>

          <div className="campus-table-wrap">
            <table className="campus-table department-table cost-centre-table">
              <thead>
                <tr>
                  <th>Cost centre</th>
                  <th>Department</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr
                    key={item.id}
                    className={selected?.id === item.id ? 'campus-selected-row' : ''}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <td>
                      <strong>{item.name}</strong>
                      <small>{item.code}</small>
                    </td>
                    <td>
                      {item.departmentName}
                      <small>{item.campus}</small>
                    </td>
                    <td
                      className={
                        !item.ownerId || item.ownerName === 'Unassigned' ? 'campus-unassigned' : ''
                      }
                    >
                      {item.ownerName || 'Unassigned'}
                    </td>
                    <td>
                      <span
                        className={`campus-status ${item.status === 'Active' ? 'is-active' : 'is-inactive'}`}
                      >
                        {item.status === 'Active' ? '● Active' : '● Inactive'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedId(item.id);
                        }}
                      >
                        Manage →
                      </button>
                    </td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={5} className="campus-no-results">
                      {costCenters.length
                        ? 'No cost centres match these filters.'
                        : 'No cost centres yet. Add a cost centre to get started.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="campus-pagination">
            <span>
              {filtered.length
                ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filtered.length)} of ${filtered.length} cost centres`
                : '0 cost centres'}
            </span>
            <label>
              Rows:{' '}
              <SearchableSelect
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(0);
                }}
              >
                {pageSizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <div>
              <button disabled={page === 0} onClick={() => setPage(page - 1)}>
                ‹
              </button>
              <span>
                {page + 1} / {pageCount}
              </span>
              <button disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>
                ›
              </button>
            </div>
          </div>
        </section>

        <aside className="card cost-centre-overview">
          <h2>Cost centre status</h2>
          <p>{costCenters.length} cost centres · status overview</p>
          {costCenters.length > 0 ? (
            <div
              className="cost-centre-pie"
              style={{
                background: `conic-gradient(var(--color-brand-300) 0 ${activeShare}%, #54b7e6 ${activeShare}% 100%)`,
              }}
              aria-label={`${activeCount} active and ${inactiveCount} inactive cost centres`}
            />
          ) : (
            <div className="cost-centre-chart-empty" aria-label="No cost centre data yet">
              No data yet
            </div>
          )}
          <div className="cost-centre-legend">
            <div>
              <span>
                <i className="cost-active-dot" />
                Active
              </span>
              <b>{activeCount}</b>
            </div>
            <div>
              <span>
                <i className="cost-inactive-dot" />
                Inactive
              </span>
              <b>{inactiveCount}</b>
            </div>
          </div>
          <div className="cost-centre-attention">
            <h3>Ownership needs attention</h3>
            <strong>{unassignedCount}</strong>
            <p>active cost centres need an owner</p>
            <button
              className="secondary-button"
              onClick={() => {
                setCampusFilter('');
                setStatusFilter('active');
                setQuery('');
                setUnassignedOnly(true);
                setPage(0);
                setSelectedId(
                  costCenters.find(
                    (item) =>
                      item.status === 'Active' &&
                      (!item.ownerId || item.ownerName === 'Unassigned'),
                  )?.id ?? selectedId,
                );
              }}
            >
              View unassigned owners →
            </button>
          </div>
        </aside>
      </div>

      {selected && (
        <section className="card cost-centre-selected-detail">
          <div>
            <small>SELECTED COST CENTRE</small>
            <h2>{selected.name}</h2>
            <p>
              {selected.code} · {selected.departmentName} · {selected.campus}
            </p>
            <small>Cost centre owner</small>
            <strong>{selected.ownerName || 'Unassigned'}</strong>
          </div>
          <div>
            <span>Record status</span>
            <strong
              className={`campus-status ${selected.status === 'Active' ? 'is-active' : 'is-inactive'}`}
            >
              ● {selected.status}
            </strong>
            <p>Existing records and history are retained.</p>
          </div>
          <div>
            <button className="primary-button" onClick={() => openForm(selected)}>
              Edit details &amp; owner →
            </button>
            <button className="secondary-button" onClick={() => toggleStatus(selected)}>
              {selected.status === 'Active' ? 'Deactivate cost centre' : 'Reactivate cost centre'}
            </button>
          </div>
        </section>
      )}

      <dialog
        ref={dialogRef}
        className="modal department-modal"
        aria-labelledby="cost-center-form-title"
        onCancel={(event) => {
          event.preventDefault();
          setDialogOpen(false);
        }}
      >
        <form className="department-form" onSubmit={save}>
          <div className="card-heading">
            <h3 id="cost-center-form-title" className="text-sm font-semibold">
              {editing ? 'Edit cost centre' : 'Add cost centre'}
            </h3>
            <button
              type="button"
              className="icon-button"
              aria-label="Close dialog"
              onClick={() => setDialogOpen(false)}
            >
              ×
            </button>
          </div>

          <div className="department-fields">
            <label>
              Cost centre name
              <input
                required
                maxLength={120}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </label>
            <label>
              Code
              <input
                required
                maxLength={32}
                value={form.code}
                readOnly
                aria-describedby="cost-centre-code-hint"
              />
              <span id="cost-centre-code-hint" className="text-[10px] text-subtle">
                Assigned automatically in sequence.
              </span>
            </label>
            <label>
              Department
              <SearchableSelect
                required
                value={form.departmentId}
                onChange={(event) => setForm({ ...form, departmentId: event.target.value })}
              >
                <option value="">Select a department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <label>
              Campus
              <SearchableSelect
                required
                value={form.campus}
                onChange={(event) => setForm({ ...form, campus: event.target.value })}
              >
                <option value="">Select a campus</option>
                {campusOptions.map((campus) => (
                  <option key={campus} value={campus}>
                    {campus}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <label className="department-description">
              Description (optional)
              <textarea
                rows={3}
                maxLength={2000}
                value={form.description ?? ''}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </label>
            <label>
              Owner (optional)
              <SearchableSelect
                value={form.ownerId}
                onChange={(event) => setForm({ ...form, ownerId: event.target.value })}
              >
                <option value="">Unassigned</option>
                {activeUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </SearchableSelect>
            </label>
            {editing && (
              <label>
                Status
                <SearchableSelect
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value as CostCenter['status'] })
                  }
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </SearchableSelect>
              </label>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-3">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={() => setDialogOpen(false)}>
              Cancel
            </button>
            <button className="primary-button" type="submit" disabled={!departments.length}>
              Save cost centre
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
