import { ApiNotificationsList } from './NotificationsPage.tsx';
import { authPortalUrl } from '../config/authPortal.ts';
import { LuArrowRight } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { SupportActivity } from '../components/activity/SupportActivity.tsx';
import { ProcurementConfigurationPage } from './ProcurementConfigurationPage.tsx';
import { SystemSettingsPage } from './SystemSettingsPage.tsx';
import { EmergenciesPage } from './EmergenciesPage.tsx';
import { FinanceNotificationsPage } from './FinanceNotificationsPage.tsx';
import type { PreviewRoleId } from '../access/roleProfiles.ts';

interface ModulePageProps {
  page: string;
  accessPages: readonly string[];
  financeView?: boolean;
  supplierView?: boolean;
  eventRole?: Extract<PreviewRoleId, 'reviewer' | 'finance' | 'procurement-officer' | 'budget-holder'>;
  data: DashboardData;
  dark: boolean;
  navigate: Navigate;
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  onViewRequest: (id: number) => void;
  toggleTheme: () => void;
  procurementCreateRequest: number;
  onProcurementSectionChange: (section: string) => void;
  onSupportReplySent: () => void;
  onOpenIssue: () => void;
  onSystemSettingsSaved: (message: string) => void;
}

export function ModulePage({
  page,
  accessPages,
  financeView = false,
  supplierView = false,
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
  onSupportReplySent,
  onOpenIssue,
  onSystemSettingsSaved,
}: ModulePageProps) {
  return (
    <section
      className={
        page === 'Procurement configuration'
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
          ? <FinanceNotificationsPage onOpenRequest={onOpenRequest} onOpenDelivery={onOpenDelivery} onOpenCatalogue={() => navigate('Catalogue approvals')} />
          : eventRole === 'budget-holder'
            ? <FinanceNotificationsPage workspace="budget-holder" onOpenRequest={onOpenRequest} onOpenDelivery={onOpenDelivery} />
          : <ApiNotificationsList onOpenRequest={onOpenRequest} onOpenDelivery={onOpenDelivery} eventRole={eventRole} showAssignedApprovals={!supplierView} pageHeading />
      ) : page === 'Emergencies' ? (
        <EmergenciesPage onViewRequest={onViewRequest} />
      ) : page === 'Log out' ? (
        <>
          <h2>Sign out</h2>
          <p>Account sign-out is managed through the GreenHill portal.</p>
          {authPortalUrl && (
            <a className="primary-button" href={authPortalUrl}>
              Open GreenHill portal
            </a>
          )}
        </>
      ) : page === 'Deliveries' || page === 'Contracts' ? (
        <section className="space-y-4">
          <div>
            <h2 className="m-0">{page}</h2>
            <p className="mb-0 mt-2 text-sm text-muted">
              {page === 'Deliveries'
                ? 'Delivery records are not yet available in the procurement workspace. You can continue to purchase order tracking or review the requisition queue.'
                : 'Contract records are not yet available in the procurement workspace. You can continue to supplier management or review purchase orders.'}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2" aria-label={`${page} related screens`}>
            {(page === 'Deliveries'
              ? [
                  { label: 'Purchase Order Tracking', target: 'Purchase Order Tracking' },
                  { label: 'Purchase Orders', target: 'Purchase Orders' },
                  { label: 'Requisitions', target: 'Requisitions' },
                ]
              : [
                  { label: 'Supplier Management', target: 'Supplier Management' },
                  { label: 'Purchase Orders', target: 'Purchase Orders' },
                  { label: 'Reports', target: 'Reports' },
                ])
              .filter(({ target }) => accessPages.includes(target))
              .map(({ label, target }) => (
                <button
                  key={target}
                  type="button"
                  className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"
                  onClick={() => navigate(target)}
                >
                  {label}
                </button>
              ))}
            {accessPages.includes('Dashboard') && (
              <button
                type="button"
                className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
                onClick={() => navigate('Dashboard')}
              >
                Return to dashboard
              </button>
            )}
          </nav>
        </section>
      ) : (
        <>
          <h2>{page}</h2>
          <button
            className="text-button"
            onClick={() => navigate(accessPages.includes('Dashboard') ? 'Dashboard' : accessPages[0] ?? page)}
          >
            Return to {accessPages.includes('Dashboard') ? 'dashboard' : 'workspace'} <LuArrowRight size={14} />
          </button>
        </>
      )}
    </section>
  );
}
