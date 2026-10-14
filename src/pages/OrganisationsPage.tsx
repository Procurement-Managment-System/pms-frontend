import { useState } from 'react';
import type { CostCenter, Department, DashboardData } from '../types';
import { DepartmentManagement } from '../components/departments/DepartmentManagement';
import { CostCenterManagement } from '../components/costCenters/CostCenterManagement';
import { addUniqueCampus } from './organisationUtils';
import { sequentialRecordCode } from '../utils/recordCodes';

interface Props {
  data: DashboardData;
  departments: Department[];
  departmentUsers: DashboardData['users'];
  departmentApiLoading: boolean;
  departmentApiError: string;
  costCenters: CostCenter[];
  campuses: string[];
  saveDepartment: (department: Department) => void | Promise<void>;
  saveCostCenter: (costCenter: CostCenter) => void;
  addCampus: (campus: string) => void;
  campusDetails: Record<string, CampusDetails>;
  saveCampusDetails: (name: string, details: CampusDetails) => void;
}

type Campus = { name: string; code: string; region: string; owner: string; active: boolean };
export type CampusDetails = {
  code?: string;
  region: string;
  ownerId: string;
  address: string;
  phone: string;
  active: boolean;
};
const regions = ['Central', 'Eastern', 'Northern', 'Western'];
const regionCodes: Record<string, string> = {
  Central: 'CEN',
  Eastern: 'EAS',
  Northern: 'NOR',
  Western: 'WES',
};

function nextCampusCode(region: string, rows: Campus[], ignoreName = '') {
  const prefix = `GH-${regionCodes[region] ?? 'CEN'}`;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  const highest = rows
    .filter((item) => item.name !== ignoreName)
    .reduce((max, item) => {
      const match = item.code.match(pattern);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
  return sequentialRecordCode(prefix, highest + 1);
}

export function OrganisationsPage({
  data,
  departments,
  departmentUsers,
  departmentApiLoading,
  departmentApiError,
  costCenters,
  campuses,
  saveDepartment,
  saveCostCenter,
  addCampus,
  campusDetails,
  saveCampusDetails,
}: Props) {
  const [tab, setTab] = useState<'Campuses' | 'Departments' | 'Cost centres'>('Campuses');
  const [campusFilter, setCampusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [selectedName, setSelectedName] = useState(campuses[0] ?? '');
  const [campusName, setCampusName] = useState('');
  const [newCampusDetails, setNewCampusDetails] = useState<CampusDetails>({
    region: regions[0],
    ownerId: '',
    address: '',
    phone: '',
    active: true,
  });
  const [campusError, setCampusError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [campusOwnerOverride, setCampusOwnerOverride] = useState<Record<string, string>>({});
  const [detailName, setDetailName] = useState('');
  const [editingCampus, setEditingCampus] = useState(false);
  const [editForm, setEditForm] = useState<CampusDetails>({
    region: regions[0],
    ownerId: '',
    address: '',
    phone: '',
    active: true,
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);
  const owners = data.users.filter((user) => user.status === 'Active');
  const campusRows: Campus[] = campuses.map((name, index) => ({
    name,
    code:
      campusDetails[name]?.code ??
      sequentialRecordCode(
        `GH-${regionCodes[campusDetails[name]?.region ?? regions[index % regions.length]]}`,
        campuses
          .slice(0, index + 1)
          .filter(
            (_, priorIndex) =>
              (campusDetails[campuses[priorIndex]]?.region ??
                regions[priorIndex % regions.length]) ===
              (campusDetails[name]?.region ?? regions[index % regions.length]),
          ).length,
      ),
    region: campusDetails[name]?.region ?? regions[index % regions.length],
    owner:
      campusOwnerOverride[name] ??
      (campusDetails[name]
        ? (owners.find((owner) => owner.id === campusDetails[name].ownerId)?.name ?? '')
        : owners.length && index % 4 !== 2
          ? owners[index % owners.length].name
          : ''),
    active: campusDetails[name]?.active ?? true,
  }));
  const filteredRows = campusRows.filter(
    (campus) =>
      (!query || `${campus.name} ${campus.owner}`.toLowerCase().includes(query.toLowerCase())) &&
      (!campusFilter || campus.region === campusFilter) &&
      (!unassignedOnly || !campus.owner) &&
      (!statusFilter || (statusFilter === 'active' ? campus.active : !campus.active)),
  );
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const rows = filteredRows.slice(page * pageSize, (page + 1) * pageSize);
  const selected = campusRows.find((campus) => campus.name === selectedName) ?? campusRows[0];
  const activeCount = campusRows.filter((campus) => campus.active).length;
  const unassignedCount = campusRows.filter((campus) => !campus.owner).length;

  function submitCampus(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addUniqueCampus(campuses, campusName);
    if (!result.campuses) {
      setCampusError(result.error);
      return;
    }
    const added = result.campuses[result.campuses.length - 1];
    addCampus(added);
    saveCampusDetails(added, {
      ...newCampusDetails,
      code: nextCampusCode(newCampusDetails.region, campusRows),
    });
    setSelectedName(added);
    setCampusName('');
    setNewCampusDetails({ region: regions[0], ownerId: '', address: '', phone: '', active: true });
    setCampusError('');
    setShowAdd(false);
  }

  return (
    <div className="organisations-page">
      <div className="organisation-tabs" role="tablist" aria-label="Organisation records">
        {(['Campuses', 'Departments', 'Cost centres'] as const).map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => {
              setCampusFilter('');
              setTab(name);
            }}
          >
            {name}
            {name === 'Campuses' && <span>{campuses.length}</span>}
          </button>
        ))}
      </div>
      {tab === 'Departments' ? (
        <DepartmentManagement
          departments={departments}
          users={departmentUsers}
          campuses={campuses}
          onSave={saveDepartment}
          initialCampusFilter={campusFilter}
          apiLoading={departmentApiLoading}
          apiError={departmentApiError}
        />
      ) : tab === 'Cost centres' ? (
        <CostCenterManagement
          costCenters={costCenters}
          departments={departments}
          users={data.users}
          campuses={campuses}
          onSave={saveCostCenter}
          initialCampusFilter={campusFilter}
        />
      ) : (
        <>
          <div className="campus-layout">
            <section className="card campus-directory" aria-labelledby="campuses-title">
              <div className="card-heading">
                <div>
                  <h2 id="campuses-title">Campus directory</h2>
                  <p>Select a campus to manage its structure and ownership.</p>
                </div>
                <button
                  className="primary-button"
                  onClick={() => setShowAdd((current) => !current)}
                >
                  + Add campus / unit
                </button>
              </div>
              {showAdd && (
                <form
                  className="campus-add-form campus-add-inline campus-create-form"
                  onSubmit={submitCampus}
                >
                  <div className="campus-form-heading">
                    <div>
                      <h2>Add campus / unit</h2>
                      <p>Enter the campus details and assign an owner.</p>
                    </div>
                  </div>
                  <label>
                    Campus or unit name
                    <input
                      required
                      maxLength={120}
                      value={campusName}
                      onChange={(event) => setCampusName(event.target.value)}
                      placeholder="Enter campus name"
                    />
                  </label>
                  <label>
                    Region
                    <select
                      required
                      value={newCampusDetails.region}
                      onChange={(event) =>
                        setNewCampusDetails({ ...newCampusDetails, region: event.target.value })
                      }
                    >
                      {regions.map((region) => (
                        <option key={region}>{region}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Campus owner
                    <select
                      value={newCampusDetails.ownerId}
                      onChange={(event) =>
                        setNewCampusDetails({ ...newCampusDetails, ownerId: event.target.value })
                      }
                    >
                      <option value="">Unassigned</option>
                      {owners.map((owner) => (
                        <option key={owner.id} value={owner.id}>
                          {owner.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Address
                    <input
                      value={newCampusDetails.address}
                      onChange={(event) =>
                        setNewCampusDetails({ ...newCampusDetails, address: event.target.value })
                      }
                      placeholder="Campus address"
                    />
                  </label>
                  <label>
                    Contact number
                    <input
                      value={newCampusDetails.phone}
                      onChange={(event) =>
                        setNewCampusDetails({ ...newCampusDetails, phone: event.target.value })
                      }
                      placeholder="Phone number"
                    />
                  </label>
                  <label>
                    Campus status
                    <select
                      value={newCampusDetails.active ? 'active' : 'inactive'}
                      onChange={(event) =>
                        setNewCampusDetails({
                          ...newCampusDetails,
                          active: event.target.value === 'active',
                        })
                      }
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </label>
                  {campusError && <p role="alert">{campusError}</p>}
                  <div className="campus-create-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setShowAdd(false)}
                    >
                      Cancel
                    </button>
                    <button className="primary-button" type="submit">
                      Save campus
                    </button>
                  </div>
                </form>
              )}
              <div className="campus-filters">
                <input
                  aria-label="Search campus or owner"
                  placeholder="Search campus or owner"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(0);
                  }}
                />
                <select
                  aria-label="Filter by region"
                  value={campusFilter}
                  onChange={(event) => {
                    setCampusFilter(event.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All regions</option>
                  {regions.map((region) => (
                    <option key={region}>{region}</option>
                  ))}
                </select>
                <select
                  aria-label="Filter by campus status"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="campus-table-wrap">
                <table className="campus-table">
                  <thead>
                    <tr>
                      <th>Campus</th>
                      <th>Region</th>
                      <th>Owner</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((campus) => (
                      <tr
                        key={campus.name}
                        className={selected?.name === campus.name ? 'campus-selected-row' : ''}
                        onClick={() => setSelectedName(campus.name)}
                      >
                        <td>
                          <strong>{campus.name}</strong>
                          <small>{campus.code}</small>
                        </td>
                        <td>{campus.region}</td>
                        <td className={!campus.owner ? 'campus-unassigned' : ''}>
                          {campus.owner || 'Unassigned'}
                        </td>
                        <td>
                          <span
                            className={`campus-status ${campus.active ? 'is-active' : 'is-inactive'}`}
                          >
                            {campus.active ? '● Active' : '● Inactive'}
                          </span>
                        </td>
                        <td>
                          <button
                            className="text-button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedName(campus.name);
                              setDetailName(campus.name);
                              setEditingCampus(false);
                            }}
                          >
                            Manage →
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={5} className="campus-no-results">
                          No campuses match these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="campus-pagination">
                <span>
                  {filteredRows.length
                    ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filteredRows.length)} of ${filteredRows.length} campuses`
                    : '0 campuses'}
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
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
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
            <aside className="card campus-overview">
              <h2>Campus overview</h2>
              <p>Active and inactive campuses</p>
              <div
                className="campus-pie"
                style={
                  {
                    '--active-share': `${campusRows.length ? (activeCount / campusRows.length) * 100 : 0}%`,
                  } as React.CSSProperties
                }
                aria-label={`${activeCount} active, ${campusRows.length - activeCount} inactive`}
              />
              <div className="campus-legend">
                <span>
                  <i className="active-dot" />
                  Active campuses
                </span>
                <b>{activeCount}</b>
                <span>
                  <i className="inactive-dot" />
                  Inactive campuses
                </span>
                <b>{campusRows.length - activeCount}</b>
              </div>
              <div className="campus-attention">
                <h3>Ownership needs attention</h3>
                <strong>{unassignedCount}</strong>
                <span>campus / unit owners missing</span>
              </div>
              <button
                className="secondary-button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('');
                  setCampusFilter('');
                  setUnassignedOnly(true);
                  setPage(0);
                  setSelectedName(campusRows.find((item) => !item.owner)?.name ?? selectedName);
                }}
              >
                View unassigned owners →
              </button>
            </aside>
          </div>
          {selected && (
            <section className="card campus-selected-detail">
              <div className="campus-summary">
                <small>SELECTED CAMPUS</small>
                <h2>{selected.name}</h2>
                <p>
                  {selected.code} · {selected.region} Region
                </p>
                <small>Campus owner</small>
                <strong>{selected.owner || 'Unassigned'}</strong>
                <button
                  className="text-button"
                  onClick={() => {
                    setDetailName(selected.name);
                    setEditingCampus(false);
                  }}
                >
                  View campus details →
                </button>
              </div>
              <div>
                <h3>Departments</h3>
                <p>{departments.filter((item) => item.campus === selected.name).length} assigned</p>
                <span>Add, edit and assign owners</span>
                <button
                  className="secondary-button"
                  onClick={() => {
                    setCampusFilter(selected.name);
                    setTab('Departments');
                  }}
                >
                  Manage departments →
                </button>
              </div>
              <div>
                <h3>Cost centres</h3>
                <p>
                  {
                    costCenters.filter(
                      (item) => item.campus === selected.name && item.status === 'Active',
                    ).length
                  }{' '}
                  active
                </p>
                <span>Add, edit and assign owners</span>
                <button
                  className="secondary-button"
                  onClick={() => {
                    setCampusFilter(selected.name);
                    setTab('Cost centres');
                  }}
                >
                  Manage cost centres →
                </button>
              </div>
              <div>
                <h3>Campus status</h3>
                <p
                  className={
                    selected.active ? 'campus-status is-active' : 'campus-status is-inactive'
                  }
                >
                  ● {selected.active ? 'Active' : 'Inactive'}
                </p>
                <span>History is retained</span>
                <button
                  className="secondary-button deactivate-button"
                  onClick={() =>
                    saveCampusDetails(selected.name, {
                      ...(campusDetails[selected.name] ?? {
                        region: selected.region,
                        ownerId: owners.find((owner) => owner.name === selected.owner)?.id ?? '',
                        address: '',
                        phone: '',
                      }),
                      active: !selected.active,
                    })
                  }
                >
                  {selected.active ? 'Deactivate campus' : 'Reactivate campus'}
                </button>
              </div>
            </section>
          )}
        </>
      )}
      {detailName &&
        (() => {
          const campus = campusRows.find((item) => item.name === detailName);
          if (!campus) return null;
          const current = campusDetails[detailName] ?? {
            code: campus.code,
            region: campus.region,
            ownerId: owners.find((owner) => owner.name === campus.owner)?.id ?? '',
            address: '',
            phone: '',
            active: campus.active,
          };
          return (
            <div
              className="campus-modal-backdrop"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setDetailName('');
              }}
            >
              <section
                className="campus-modal card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="campus-dialog-title"
              >
                <div className="campus-modal-heading">
                  <div>
                    <small>{editingCampus ? 'EDIT CAMPUS' : 'CAMPUS DETAILS'}</small>
                    <h2 id="campus-dialog-title">
                      {editingCampus ? `Edit ${detailName}` : detailName}
                    </h2>
                  </div>
                  <button
                    aria-label="Close campus details"
                    onClick={() => {
                      setDetailName('');
                      setEditingCampus(false);
                    }}
                  >
                    ×
                  </button>
                </div>
                {editingCampus ? (
                  <form
                    className="campus-edit-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const code =
                        editForm.region === current.region
                          ? current.code
                          : nextCampusCode(editForm.region, campusRows, detailName);
                      saveCampusDetails(detailName, { ...editForm, code });
                      setCampusOwnerOverride((currentOwners) => {
                        const next = { ...currentOwners };
                        delete next[detailName];
                        return next;
                      });
                      setEditingCampus(false);
                    }}
                  >
                    <label>
                      Campus name
                      <input value={detailName} readOnly />
                    </label>
                    <label>
                      Region
                      <select
                        value={editForm.region}
                        onChange={(event) =>
                          setEditForm({ ...editForm, region: event.target.value })
                        }
                      >
                        {regions.map((region) => (
                          <option key={region}>{region}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Campus owner
                      <select
                        value={editForm.ownerId}
                        onChange={(event) =>
                          setEditForm({ ...editForm, ownerId: event.target.value })
                        }
                      >
                        <option value="">Select an owner</option>
                        {owners.map((owner) => (
                          <option key={owner.id} value={owner.id}>
                            {owner.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Address
                      <input
                        value={editForm.address}
                        onChange={(event) =>
                          setEditForm({ ...editForm, address: event.target.value })
                        }
                        placeholder="Campus address"
                      />
                    </label>
                    <label>
                      Contact number
                      <input
                        value={editForm.phone}
                        onChange={(event) =>
                          setEditForm({ ...editForm, phone: event.target.value })
                        }
                        placeholder="Phone number"
                      />
                    </label>
                    <label>
                      Campus status
                      <select
                        value={editForm.active ? 'active' : 'inactive'}
                        onChange={(event) =>
                          setEditForm({ ...editForm, active: event.target.value === 'active' })
                        }
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </label>
                    <div className="campus-modal-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setEditingCampus(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="primary-button">
                        Save changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="campus-detail-grid">
                      <div>
                        <small>Campus code</small>
                        <strong>{current.code ?? campus.code}</strong>
                      </div>
                      <div>
                        <small>Region</small>
                        <strong>{current.region}</strong>
                      </div>
                      <div>
                        <small>Campus owner</small>
                        <strong>
                          {campusDetails[detailName]
                            ? owners.find((owner) => owner.id === current.ownerId)?.name ||
                              'Unassigned'
                            : campus.owner || 'Unassigned'}
                        </strong>
                      </div>
                      <div>
                        <small>Status</small>
                        <strong
                          className={
                            campus.active ? 'campus-status is-active' : 'campus-status is-inactive'
                          }
                        >
                          {campus.active ? 'Active' : 'Inactive'}
                        </strong>
                      </div>
                      <div>
                        <small>Address</small>
                        <strong>{current.address || 'Not provided'}</strong>
                      </div>
                      <div>
                        <small>Contact number</small>
                        <strong>{current.phone || 'Not provided'}</strong>
                      </div>
                    </div>
                    <div className="campus-modal-actions">
                      <button className="secondary-button" onClick={() => setDetailName('')}>
                        Close
                      </button>
                      <button
                        className="primary-button"
                        onClick={() => {
                          setEditForm(current);
                          setEditingCampus(true);
                        }}
                      >
                        Edit campus
                      </button>
                    </div>
                  </>
                )}
              </section>
            </div>
          );
        })()}
    </div>
  );
}
