import { useState } from 'react';
import type { CostCenter, Department, DashboardData } from '../types';
import { DepartmentManagement } from '../components/departments/DepartmentManagement';
import { CostCenterManagement } from '../components/costCenters/CostCenterManagement';
import { addUniqueCampus, filterByCampus } from './organisationUtils';

interface Props {
  data: DashboardData;
  departments: Department[];
  costCenters: CostCenter[];
  campuses: string[];
  saveDepartment: (department: Department) => void;
  saveCostCenter: (costCenter: CostCenter) => void;
  addCampus: (campus: string) => void;
}

export function OrganisationsPage({ data, departments, costCenters, campuses, saveDepartment, saveCostCenter, addCampus }: Props) {
  const [tab, setTab] = useState<'Departments' | 'Cost centres' | 'Campuses'>('Departments');
  const [campusFilter, setCampusFilter] = useState('');
  const [campusName, setCampusName] = useState('');
  const [campusError, setCampusError] = useState('');
  const filteredDepartments = filterByCampus(departments, campusFilter);
  const filteredCostCenters = filterByCampus(costCenters, campusFilter);
  return <div className="organisations-page">
    <div className="organisation-toolbar">
      <label>Filter by campus
        <select aria-label="Filter organisations by campus" value={campusFilter} onChange={(event) => setCampusFilter(event.target.value)}>
          <option value="">All campuses</option>
          {campuses.map((campus) => <option key={campus} value={campus}>{campus}</option>)}
        </select>
      </label>
    </div>
    <div className="organisation-tabs" role="tablist" aria-label="Organisation records">
      <button role="tab" aria-selected={tab === 'Departments'} onClick={() => setTab('Departments')}>Departments <span>{departments.length}</span></button>
      <button role="tab" aria-selected={tab === 'Cost centres'} onClick={() => setTab('Cost centres')}>Cost centres <span>{costCenters.length}</span></button>
      <button role="tab" aria-selected={tab === 'Campuses'} onClick={() => setTab('Campuses')}>Campuses <span>{campuses.length}</span></button>
    </div>
    {tab === 'Departments'
      ? <DepartmentManagement departments={filteredDepartments} users={data.users} campuses={campuses} onSave={saveDepartment} />
      : tab === 'Cost centres'
        ? <CostCenterManagement costCenters={filteredCostCenters} departments={filteredDepartments} users={data.users} campuses={campuses} onSave={saveCostCenter} />
        : <section className="card detail-card" aria-labelledby="campuses-title">
          <div className="card-heading"><div><h2 id="campuses-title">Campus directory</h2><p className="mt-2">Add campuses to use when assigning departments and cost centres.</p></div></div>
          <form className="campus-add-form" onSubmit={(event) => {
            event.preventDefault();
            const result = addUniqueCampus(campuses, campusName);
            if (!result.campuses) {
              setCampusError(result.error);
              return;
            }
            addCampus(result.campuses[result.campuses.length - 1]);
            setCampusName('');
            setCampusError('');
          }}>
            <label htmlFor="new-campus">Campus name</label>
            <input id="new-campus" required maxLength={120} value={campusName} onChange={(event) => setCampusName(event.target.value)} placeholder="Enter campus name" />
            <button className="primary-button" type="submit">Add campus</button>
          </form>
          {campusError && <p role="alert" className="mt-3">{campusError}</p>}
          <div className="mt-5 overflow-x-auto"><table><thead><tr><th>Campus</th></tr></thead><tbody>
            {campuses.map((campus) => <tr key={campus}><td>{campus}</td></tr>)}
          </tbody></table></div>
        </section>}
  </div>;
}
