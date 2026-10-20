import { ApiNotificationsList } from './NotificationsPage.tsx';
import { LuArrowRight } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { SupportActivity } from '../components/activity/SupportActivity.tsx';
import { OrganisationsPage } from './OrganisationsPage.tsx';
import { ProcurementConfigurationPage } from './ProcurementConfigurationPage.tsx';
import { SystemSettingsPage } from './SystemSettingsPage.tsx';
import { WorkflowConfigurationPage } from './WorkflowConfigurationPage.tsx';
import { EmergenciesPage } from './EmergenciesPage.tsx';
import type { CampusDetails } from '../api/organisations/campuses.ts';
import type { CostCenter, Department } from '../types';

interface ModulePageProps {
  page: string;
  data: DashboardData;
  dark: boolean;
  navigate: Navigate;
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  onViewRequest: (id: number) => void;
  toggleTheme: () => void;
  departments: Department[];
  saveDepartment: (department: Department) => void | Promise<void>;
  departmentUsers: DashboardData['users'];
  departmentApiLoading: boolean;
  departmentApiError: string;
  costCenters: CostCenter[];
  saveCostCenter: (costCenter: CostCenter) => void | Promise<void>;
  campuses: string[];
  addCampus: (campus: string) => void;
  procurementCreateRequest: number;
  onProcurementSectionChange: (section: string) => void;
  workflowCreateRequest: number;
  campusDetails: Record<string, CampusDetails>;
  saveCampusDetails: (name: string, details: CampusDetails) => void | Promise<void>;
  onSupportReplySent: () => void;
  onOpenIssue: () => void;
  onSystemSettingsSaved: (message: string) => void;
}

export function ModulePage({
  page,
  data,
  dark,
  navigate,
  onOpenRequest,
  onOpenDelivery,
  onViewRequest,
  toggleTheme,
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
  workflowCreateRequest,
  campusDetails,
  saveCampusDetails,
  onSupportReplySent,
  onOpenIssue,
  onSystemSettingsSaved,
}: ModulePageProps) {
  return (
    <section
      className={
        page === 'Procurement configuration' || page === 'Workflow configuration'
          ? 'configuration-module'
          : page === 'Support & activity' || page === 'System settings'
            ? 'support-module'
            : 'card detail-card'
      }
    >
      {page === 'Procurement configuration' ? (
        <ProcurementConfigurationPage
          createRequest={procurementCreateRequest}
          onSectionChange={onProcurementSectionChange}
        />
      ) : page === 'Workflow configuration' ? (
        <WorkflowConfigurationPage createRequest={workflowCreateRequest} />
      ) : page === 'Organisations' ? (
        <OrganisationsPage
          data={data}
          departments={departments}
          departmentUsers={departmentUsers}
          departmentApiLoading={departmentApiLoading}
          departmentApiError={departmentApiError}
          costCenters={costCenters}
          campuses={campuses}
          saveDepartment={saveDepartment}
          saveCostCenter={saveCostCenter}
          addCampus={addCampus}
          campusDetails={campusDetails}
          saveCampusDetails={saveCampusDetails}
        />
      ) : page === 'Support & activity' ? (
        <SupportActivity
          campuses={data.workspaces.map((workspace) => workspace.name)}
          onReplySent={onSupportReplySent}
          onOpenIssue={onOpenIssue}
        />
      ) : page === 'System settings' ? (
        <SystemSettingsPage onSaved={onSystemSettingsSaved} />
      ) : page === 'Personal settings' ? (
        <>
          <h2>Appearance</h2>
          <p>Choose how your administration workspace looks.</p>
          <button className="primary-button" onClick={() => toggleTheme()}>
            Switch to {dark ? 'light' : 'dark'} mode
          </button>
        </>
      ) : page === 'Notifications' ? (
        <ApiNotificationsList onOpenRequest={onOpenRequest} onOpenDelivery={onOpenDelivery} />
      ) : page === 'Emergencies' ? (
        <EmergenciesPage onViewRequest={onViewRequest} />
      ) : page === 'Log out' ? (
        <>
          <h2>Sign out</h2>
          <p>Account sign-out is managed through the GreenHill portal.</p>
          <a className="primary-button" href="https://greenhill-auth-frontend2.onrender.com/">
            Open GreenHill portal
          </a>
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

