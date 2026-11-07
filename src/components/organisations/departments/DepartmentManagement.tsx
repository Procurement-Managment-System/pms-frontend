import { adminConfigurationApi } from '../../../api/settings/systemSettings.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LuCirclePlus, LuSearch } from 'react-icons/lu';
import type { Department, User } from '../../../types';
import { buildDepartment, filterDepartments } from '../../../utils/departmentUtils.ts';
import { sequentialRecordCode } from '../../../utils/recordCodes.ts';

interface DepartmentManagementProps {
  departments: Department[];
  users: User[];
  campuses: string[];
  onSave: (department: Department) => void | Promise<void>;
  initialCampusFilter?: string;
  apiLoading?: boolean;
  apiError?: string;
}

type DepartmentForm = Omit<Department, 'id' | 'headName'>;
const emptyDepartment: DepartmentForm = {
  code: '',
  name: '',
  description: '',
  headId: '',
  campus: '',
  status: 'Active',
};
const pageSizes = [5, 10, 20];

export function DepartmentManagement({
  departments,
  users,
  campuses,
  onSave,
  initialCampusFilter = '',
  apiLoading = false,
  apiError = '',
}: DepartmentManagementProps) {
  const [query, setQuery] = useState('');
  const [campusFilter, setCampusFilter] = useState(initialCampusFilter);
  const [statusFilter, setStatusFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(departments[0]?.id ?? '');
  const [viewingId, setViewingId] = useState('');
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(emptyDepartment);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const availableUsers = users.filter((user) => user.status === 'Active');

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [dialogOpen]);

  const filteredDepartments = useMemo(
    () =>
      filterDepartments(departments, query).filter(
        (department) =>
          (!campusFilter || department.campus === campusFilter) &&
          (!statusFilter || department.status.toLowerCase() === statusFilter) &&
          (!unassignedOnly || !department.headId),
      ),
    [departments, query, campusFilter, statusFilter, unassignedOnly],
  );

  const pageCount = Math.max(1, Math.ceil(filteredDepartments.length / pageSize));
  const visibleDepartments = filteredDepartments.slice(page * pageSize, (page + 1) * pageSize);
  const selected = departments.find((department) => department.id === selectedId) ?? departments[0];
  const unassignedCount = departments.filter((department) => !department.headId).length;
  const campusCounts = campuses
    .map((campus) => ({
      campus,
      count: departments.filter((item) => item.campus === campus).length,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);
  const totalLinked = campusCounts.reduce((total, item) => total + item.count, 0);
  const campusColors = ['#8980ff', '#54b7e6', '#f1c744', '#49c77c', '#e17a9b', '#e88d4a'];
  const pieStyle = {
    background: totalLinked
      ? `conic-gradient(${campusCounts
          .map((item, index) => {
            const start =
              (campusCounts.slice(0, index).reduce((total, entry) => total + entry.count, 0) /
                totalLinked) *
              100;
            const end = start + (item.count / totalLinked) * 100;
            return `${campusColors[index % campusColors.length]} ${start}% ${end}%`;
          })
          .join(', ')})`
      : undefined,
  };

  async function openForm(department?: Department) {
    let generatedCode = '';
    try {
      if (!department) generatedCode = (await adminConfigurationApi.reserveCode('department')).code;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not generate a code.');
      return;
    }
    setEditing(department ?? null);
    const departmentIndex = department
      ? departments.findIndex((item) => item.id === department.id)
      : -1;
    setForm(
      department
        ? {
            code: department.code ?? sequentialRecordCode('DEP', departmentIndex + 1),
            name: department.name,
            description: department.description,
            headId: department.headId,
            campus: department.campus,
            status: department.status,
          }
        : {
            ...emptyDepartment,
            code: generatedCode,
            campus: campuses[0] ?? '',
          },
    );
    setError('');
    setDialogOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildDepartment(form, editing, users, campuses, crypto.randomUUID());
    if (!result.department) {
      setError(result.error);
      return;
    }

    try {
      await onSave(result.department);
      setSelectedId(result.department.id);
      setDialogOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save the department.');
    }
  }

  async function changeStatus(department: Department) {
    setActionError('');
    try {
      await onSave({
        ...department,
        status: department.status === 'Active' ? 'Inactive' : 'Active',
      });
    } catch (reason) {
      setActionError(
        reason instanceof Error ? reason.message : 'Unable to update department status.',
      );
    }
  }

  const viewing = departments.find((department) => department.id === viewingId);

  return (
    <div className="department-management">
      {apiLoading && (
        <p role="status" className="mb-3">
          Loading departments from the API...
        </p>
      )}
      {apiError && (
        <p role="alert" className="mb-3">
          {apiError}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mb-3">
          {actionError}
        </p>
      )}

      {viewing ? (
        <section className="department-details-page">
          <div className="department-detail-toolbar">
            <button className="text-button" onClick={() => setViewingId('')}>
              ← Back to departments
            </button>
            <span>Organisations / Departments / Details</span>
          </div>

          <div className="card department-detail-hero">
            <div>
              <small>DEPARTMENT DETAILS</small>
              <h2>{viewing.name}</h2>
              <p>
                {viewing.code || sequentialRecordCode('DEP', departments.indexOf(viewing) + 1)} ·{' '}
                {viewing.campus}
              </p>
            </div>
            <span
              className={`campus-status ${viewing.status === 'Active' ? 'is-active' : 'is-inactive'}`}
            >
              ● {viewing.status}
            </span>
          </div>

          <section className="card department-detail-card">
            <div className="card-heading">
              <div>
                <h2>Department information</h2>
                <p>Review the department record, campus link and ownership.</p>
              </div>
              <button className="primary-button" onClick={() => openForm(viewing)}>
                Edit details &amp; owner
              </button>
            </div>

            <div className="department-detail-grid">
              <div>
                <small>Department name</small>
                <strong>{viewing.name}</strong>
              </div>
              <div>
                <small>Department code</small>
                <strong>
                  {viewing.code || sequentialRecordCode('DEP', departments.indexOf(viewing) + 1)}
                </strong>
              </div>
              <div>
                <small>Campus</small>
                <strong>{viewing.campus}</strong>
              </div>
              <div>
                <small>Department head</small>
                <strong>{viewing.headName || 'Unassigned'}</strong>
              </div>
              <div className="department-description-detail">
                <small>Description</small>
                <strong>{viewing.description || 'No description provided.'}</strong>
              </div>
              <div>
                <small>Record status</small>
                <strong
                  className={`campus-status ${viewing.status === 'Active' ? 'is-active' : 'is-inactive'}`}
                >
                  ● {viewing.status}
                </strong>
              </div>
            </div>

            <div className="department-detail-actions">
              <p>Existing records and history are retained when a department is deactivated.</p>
              <button className="secondary-button" onClick={() => changeStatus(viewing)}>
                {viewing.status === 'Active' ? 'Deactivate department' : 'Reactivate department'}
              </button>
            </div>
          </section>
        </section>
      ) : (
        <>
          <div className="department-workspace">
            <section className="card department-directory" aria-labelledby="departments-title">
              <div className="card-heading">
                <div>
                  <h2 id="departments-title">Department directory</h2>
                  <p>Select a record to manage its links, ownership and status.</p>
                </div>
                <button
                  className="primary-button inline-flex items-center gap-2"
                  onClick={() => openForm()}
                >
                  <LuCirclePlus size={17} aria-hidden="true" /> Add department
                </button>
              </div>

              <div className="department-filters">
                <label className="department-search">
                  <LuSearch size={18} aria-hidden="true" />
                  <input
                    aria-label="Search department or head"
                    placeholder="Search department or head"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(0);
                    }}
                  />
                </label>
                <select
                  aria-label="Filter departments by campus"
                  value={campusFilter}
                  onChange={(event) => {
                    setCampusFilter(event.target.value);
                    setPage(0);
                    setUnassignedOnly(false);
                  }}
                >
                  <option value="">All campuses</option>
                  {campuses.map((campus) => (
                    <option key={campus} value={campus}>
                      {campus}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter departments by status"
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
                </select>
              </div>

              <div className="campus-table-wrap">
                <table className="campus-table department-table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Campus</th>
                      <th>Head</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDepartments.map((department) => (
                      <tr
                        key={department.id}
                        className={selected?.id === department.id ? 'campus-selected-row' : ''}
                        onClick={() => setSelectedId(department.id)}
                      >
                        <td>
                          <strong>{department.name}</strong>
                          <small>
                            {department.code ||
                              sequentialRecordCode('DEP', departments.indexOf(department) + 1)}
                          </small>
                        </td>
                        <td>{department.campus}</td>
                        <td className={!department.headId ? 'campus-unassigned' : ''}>
                          {department.headName || 'Unassigned'}
                        </td>
                        <td>
                          <span
                            className={`campus-status ${department.status === 'Active' ? 'is-active' : 'is-inactive'}`}
                          >
                            {department.status === 'Active' ? '● Active' : '● Inactive'}
                          </span>
                        </td>
                        <td>
                          <button
                            className="text-button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedId(department.id);
                              setViewingId(department.id);
                            }}
                          >
                            Manage →
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!visibleDepartments.length && (
                      <tr>
                        <td colSpan={5} className="campus-no-results">
                          {departments.length
                            ? 'No departments match these filters.'
                            : 'No departments yet. Add a department to get started.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="campus-pagination">
                <span>
                  {filteredDepartments.length
                    ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filteredDepartments.length)} of ${filteredDepartments.length} departments`
                    : '0 departments'}
                </span>
                <label>
                  Rows:{' '}
                  <select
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
                  </select>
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

            <aside className="card department-overview">
              <h2>Departments by campus</h2>
              <p>{departments.length} departments · linked to campuses</p>
              {departments.length > 0 ? (
                <div
                  className="department-pie"
                  style={pieStyle}
                  aria-label="Department distribution by campus"
                />
              ) : (
                <div className="department-chart-empty" aria-label="No department data yet">
                  No data yet
                </div>
              )}
              <div className="department-campus-legend">
                {campusCounts.slice(0, 3).map((item, index) => (
                  <div key={item.campus}>
                    <span>
                      <i style={{ background: campusColors[index % campusColors.length] }} />
                      {item.campus}
                    </span>
                    <b>{item.count}</b>
                  </div>
                ))}
                {departments.length >
                  campusCounts.slice(0, 3).reduce((total, item) => total + item.count, 0) && (
                  <div>
                    <span>
                      <i style={{ background: campusColors[3] }} />
                      Other campuses
                    </span>
                    <b>
                      {departments.length -
                        campusCounts.slice(0, 3).reduce((total, item) => total + item.count, 0)}
                    </b>
                  </div>
                )}
              </div>
              <div className="department-attention">
                <h3>Clear department ownership</h3>
                <p>Review departments without an assigned head.</p>
                <button
                  className="secondary-button"
                  onClick={() => {
                    setCampusFilter('');
                    setStatusFilter('');
                    setQuery('');
                    setUnassignedOnly(true);
                    setPage(0);
                    setSelectedId(
                      departments.find((department) => !department.headId)?.id ?? selectedId,
                    );
                  }}
                >
                  View unassigned heads →
                </button>
                <strong>{unassignedCount}</strong>
              </div>
            </aside>
          </div>

          {selected && (
            <section className="card department-selected-detail">
              <div>
                <small>SELECTED DEPARTMENT</small>
                <h2>{selected.name}</h2>
                <p>
                  {selected.code || sequentialRecordCode('DEP', departments.indexOf(selected) + 1)}{' '}
                  · {selected.campus}
                </p>
                <small>Department head</small>
                <strong>{selected.headName || 'Unassigned'}</strong>
                {selected.description && (
                  <p className="department-selected-description">{selected.description}</p>
                )}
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
                <button className="primary-button" onClick={() => setViewingId(selected.id)}>
                  View details →
                </button>
                <button className="secondary-button" onClick={() => changeStatus(selected)}>
                  {selected.status === 'Active' ? 'Deactivate department' : 'Reactivate department'}
                </button>
              </div>
            </section>
          )}
        </>
      )}

      <dialog
        ref={dialogRef}
        className="modal department-modal"
        aria-labelledby="department-form-title"
        onCancel={(event) => {
          event.preventDefault();
          setDialogOpen(false);
        }}
      >
        <form className="department-form" onSubmit={save}>
          <div className="card-heading">
            <h3 id="department-form-title" className="text-sm font-semibold">
              {editing ? 'Edit department' : 'Add department'}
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
              Department name
              <input
                required
                maxLength={120}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </label>
            <label>
              Department code
              <input
                maxLength={20}
                value={form.code ?? ''}
                readOnly
                aria-describedby="department-code-hint"
              />
              <span id="department-code-hint" className="text-[10px] text-subtle">
                Assigned automatically in sequence.
              </span>
            </label>
            <label>
              Department head
              <select
                value={form.headId}
                onChange={(event) => setForm({ ...form, headId: event.target.value })}
              >
                <option value="">Unassigned</option>
                {availableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} · {user.email}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Campus
              <select
                required
                value={form.campus}
                onChange={(event) => setForm({ ...form, campus: event.target.value })}
              >
                <option value="">Select a campus</option>
                {campuses.map((campus) => (
                  <option key={campus} value={campus}>
                    {campus}
                  </option>
                ))}
              </select>
            </label>
            <label className="department-description">
              Description
              <textarea
                maxLength={500}
                rows={2}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </label>
            {editing && (
              <label>
                Status
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value as Department['status'] })
                  }
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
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
            <button className="primary-button" type="submit" disabled={!campuses.length}>
              Save department
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
