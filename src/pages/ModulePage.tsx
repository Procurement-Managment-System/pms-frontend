import { useState } from 'react';
import { LuArrowRight, LuSearch, LuShieldCheck } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { UserList } from '../components/users/UserList';
import { SupportActivity } from '../components/activity/SupportActivity';
import { OrganisationsPage } from './OrganisationsPage';
import { ProcurementConfigurationPage } from './ProcurementConfigurationPage';
import type { CampusDetails } from './OrganisationsPage';
import type { CostCenter, Department } from '../types';

interface ModulePageProps {
  page: string;
  data: DashboardData;
  dark: boolean;
  navigate: Navigate;
  toggleTheme: () => void;
  openAssignRole: () => void;
  departments: Department[];
  saveDepartment: (department: Department) => void | Promise<void>;
  departmentUsers: DashboardData['users'];
  departmentApiLoading: boolean;
  departmentApiError: string;
  costCenters: CostCenter[];
  saveCostCenter: (costCenter: CostCenter) => void;
  campuses: string[];
  addCampus: (campus: string) => void;
  procurementCreateRequest: number;
  onProcurementSectionChange: (section: string) => void;
  campusDetails: Record<string, CampusDetails>;
  saveCampusDetails: (name: string, details: CampusDetails) => void;
  onSupportReplySent: () => void;
}

export function ModulePage({
  page,
  data,
  dark,
  navigate,
  toggleTheme,
  openAssignRole,
  departments,
  saveDepartment,
  departmentUsers,
  departmentApiLoading,
  departmentApiError,
  costCenters,
  saveCostCenter,
  campuses,
  addCampus,
  procurementCreateRequest,
  onProcurementSectionChange,
  campusDetails,
  saveCampusDetails,
  onSupportReplySent,
}: ModulePageProps) {
  const [query, setQuery] = useState('');
  return (
    <section className={page === 'Procurement configuration' ? 'procurement-module' : page === 'Support & activity' ? 'support-module' : 'card detail-card'}>
      {page === 'Procurement configuration' ? (
        <ProcurementConfigurationPage createRequest={procurementCreateRequest} onSectionChange={onProcurementSectionChange} />
      ) : page === 'Organisations' ? (
        <OrganisationsPage data={data} departments={departments} departmentUsers={departmentUsers} departmentApiLoading={departmentApiLoading} departmentApiError={departmentApiError} costCenters={costCenters} campuses={campuses} saveDepartment={saveDepartment} saveCostCenter={saveCostCenter} addCampus={addCampus} campusDetails={campusDetails} saveCampusDetails={saveCampusDetails} />
      ) : page === 'Users & permissions' ? (
        <>
          <div className="search-box">
            <LuSearch size={18} />
            <input
              placeholder="Search users or roles…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <UserList users={data.users} query={query} />
          <h2 className="mt-8">Configured roles</h2>
          {data.roles.map((role) => (
            <div className="detail-row" key={role.id}>
              <LuShieldCheck size={19} aria-hidden="true" />
              <span>{role.name}</span>
              <button className="text-button" onClick={openAssignRole}>
                Assign role <LuArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </>
      ) : page === 'Support & activity' ? (
        <SupportActivity records={data.activity.records} campuses={data.workspaces.map((workspace) => workspace.name)} onReplySent={onSupportReplySent} />
      ) : page === 'Personal settings' ? (
        <>
          <h2>Appearance</h2>
          <p>Choose how your administration workspace looks.</p>
          <button className="primary-button" onClick={() => toggleTheme()}>
            Switch to {dark ? 'light' : 'dark'} mode
          </button>
        </>
      ) : page === 'Log out' ? (
        <>
          <h2>You are using a local preview</h2>
          <p>Connect your authentication service to enable account sessions.</p>
          <button className="primary-button" onClick={() => navigate('Dashboard')}>
            Return to dashboard
          </button>
        </>
      ) : (
        <>
          <h2>{page}</h2>
          <p>
            {page === 'Notifications'
              ? data.notifications.length
                ? data.notifications.map((item) => item.message).join(' ')
                : 'No notifications.'
              : 'This module is ready for your school’s data. Connect the backend to manage records here.'}
          </p>
          <button className="text-button" onClick={() => navigate('Dashboard')}>
            Return to dashboard <LuArrowRight size={14} />
          </button>
        </>
      )}
    </section>
  );
}
