import { ApiNotificationsList } from './NotificationsPage.tsx';
import { LuArrowRight } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { SupportActivity } from '../components/activity/SupportActivity.tsx';
import { ProcurementConfigurationPage } from './ProcurementConfigurationPage.tsx';
import { SystemSettingsPage } from './SystemSettingsPage.tsx';
import { WorkflowConfigurationPage } from './WorkflowConfigurationPage.tsx';
import { EmergenciesPage } from './EmergenciesPage.tsx';
import { FinanceNotificationsPage } from './FinanceNotificationsPage.tsx';
import type { PreviewRoleId } from '../access/roleProfiles.ts';

interface ModulePageProps {
  page: string;
  financeView?: boolean;
  eventRole?: Extract<PreviewRoleId, 'department-head' | 'finance' | 'procurement-officer' | 'budget-holder'>;
  data: DashboardData;
  dark: boolean;
  navigate: Navigate;
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  onViewRequest: (id: number) => void;
  toggleTheme: () => void;
  procurementCreateRequest: number;
  onProcurementSectionChange: (section: string) => void;
  workflowCreateRequest: number;
  onSupportReplySent: () => void;
  onOpenIssue: () => void;
  onSystemSettingsSaved: (message: string) => void;
}

export function ModulePage({
  page,
  financeView = false,
  eventRole,
  data,
  dark,
  navigate,
  onOpenRequest,
  onOpenDelivery,
  onViewRequest,
  toggleTheme,
  procurementCreateRequest,
  onProcurementSectionChange,
  workflowCreateRequest,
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
        financeView
          ? <FinanceNotificationsPage onOpenRequest={onOpenRequest} onOpenDelivery={onOpenDelivery} />
          : <ApiNotificationsList onOpenRequest={onOpenRequest} onOpenDelivery={onOpenDelivery} eventRole={eventRole} />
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
          <button className="text-button" onClick={() => navigate('Dashboard')}>
            Return to dashboard <LuArrowRight size={14} />
          </button>
        </>
      )}
    </section>
  );
}

