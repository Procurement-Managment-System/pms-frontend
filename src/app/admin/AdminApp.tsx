import { useCurrentTime } from '../../hooks/useCurrentTime.ts';
/**
 * The signed-in app for every role except the Department Head workspace. Moved unchanged from
 * src/App.tsx in Phase 3c-2; its page content is split into areas in Phases 6–8.
 */
import { BudgetSubmissions } from '../../components/budget-holder/BudgetSubmissions.tsx';
import { DashboardFeedback } from '../../components/admin-dashboard/DashboardFeedback.tsx';
import { emptyDashboard } from '../../data/admin-dashboard/emptyDashboard.ts';
import { accessProfileForRoles } from '../../access/roleProfiles.ts';
import {
  CurrentSessionContext,
  type CurrentSessionUser,
} from '../../access/CurrentSessionContext.ts';
import type { CampusApiRecord } from '../../api/organisations/campuses.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { lazy, Suspense, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  LuCircleCheck,
  LuDownload,
  LuFilePlus2,
  LuPlus,
  LuRefreshCw,
  LuTriangleAlert,
  LuUserRoundPlus,
} from 'react-icons/lu';
import { AppShell } from '../../components/layout/AppShell.tsx';
import { navigationForAccess, requestNavigationForAccess } from '../../config/navigation.ts';
import { AssignRoleDialog } from '../../components/users/AssignRoleDialog.tsx';
import type { BudgetToolbarActions } from '../../components/budget-holder/BudgetToolbarActions.ts';
import { useDashboard } from '../../hooks/admin-dashboard/useDashboard.ts';
import { useToast } from '../../hooks/useToast.ts';
import type { User } from '../../types';
import { NonCatalogueRequestForm } from '../../components/department-head/NonCatalogueRequestForm.tsx';
import '../../styles/budget-holder/consistency.css';
import '../../styles/budget-holder/page-spacing.css';
import { ReportIssueModal } from '../../components/activity/ReportIssueModal.tsx';
import { can, usesNonApproverLayout } from '../../access/roleProfiles.ts';
import { DepartmentHeadPreviewContext } from '../../access/DepartmentHeadPreviewContext.ts';
import { useRolePreview } from '../../access/useRolePreview.ts';
import { AccessProvider } from '../../access/AccessContext.tsx';
import {
  ConfigurationWorkspace,
  ConfigurationProvider,
} from '../../components/system-admin/ConfigurationWorkspace.tsx';
import { isConfigurationPage } from '../../data/system-admin/navigation.ts';
import { ErrorBoundary, PageErrorFallback } from '../errors/index.ts';
import { useLanguagePreference } from '../preferences/useLanguagePreference.ts';
import { useThemePreference } from '../preferences/useThemePreference.ts';
import { useAdminNavigation } from './useAdminNavigation.ts';
import { parseRequestStatusGroup } from '../../lib/budgetHolder/overview.ts';

/** The Budget Holder Request Review status filter from the address (`?status=rejected`). */
const budgetHolderReviewStatus = () =>
  parseRequestStatusGroup(new URLSearchParams(window.location.search).get('status'));
import { AUDITOR_PAGES, SHELL_NAVIGATE_EVENT } from '../../pages/auditor/auditorPages.ts';
import { formatDateTime } from '../../lib/format/index.ts';

const FinanceAuditTrailPage = lazy(() =>
  import('../../pages/FinanceAuditTrailPage.tsx').then(({ FinanceAuditTrailPage }) => ({ default: FinanceAuditTrailPage })),
);
const ContractOfficerWorkspace = lazy(() =>
  import('../../pages/ContractOfficerWorkspace.tsx').then(({ ContractOfficerWorkspace }) => ({ default: ContractOfficerWorkspace })),
);
const ProcurementOfficerDashboard = lazy(() =>
  import('../../pages/ProcurementOfficerDashboard.tsx').then(({ ProcurementOfficerDashboard }) => ({ default: ProcurementOfficerDashboard })),
);
const OrganisationApprovalRequests = lazy(() =>
  import('../../pages/NotificationsPage.tsx').then(({ OrganisationApprovalRequests }) => ({ default: OrganisationApprovalRequests })),
);
const FinanceCatalogueApprovalsPage = lazy(() =>
  import('../../pages/FinanceCatalogueApprovalsPage.tsx').then(({ FinanceCatalogueApprovalsPage }) => ({ default: FinanceCatalogueApprovalsPage })),
);
const DepartmentHeadWorkspace = lazy(() =>
  import('../../pages/DepartmentHeadWorkspace.tsx').then(({ DepartmentHeadWorkspace }) => ({ default: DepartmentHeadWorkspace })),
);
const NonApproverDashboardPage = lazy(() =>
  import('../../pages/NonApproverDashboardPage.tsx').then(({ NonApproverDashboardPage }) => ({ default: NonApproverDashboardPage })),
);
const BudgetHolderPurchaseOrdersPage = lazy(() =>
  import('../../pages/BudgetHolderPurchaseOrdersPage.tsx').then(({ BudgetHolderPurchaseOrdersPage }) => ({ default: BudgetHolderPurchaseOrdersPage })),
);
const BudgetHolderBudgetAvailabilityPage = lazy(() =>
  import('../../pages/BudgetHolderBudgetAvailabilityPage.tsx').then(({ BudgetHolderBudgetAvailabilityPage }) => ({ default: BudgetHolderBudgetAvailabilityPage })),
);
const BudgetHolderAllocatedBudgetPage = lazy(() =>
  import('../../pages/BudgetHolderAllocatedBudgetPage.tsx').then(({ BudgetHolderAllocatedBudgetPage }) => ({ default: BudgetHolderAllocatedBudgetPage })),
);
const BudgetHolderCommittedBudgetPage = lazy(() =>
  import('../../pages/BudgetHolderCommittedBudgetPage.tsx').then(({ BudgetHolderCommittedBudgetPage }) => ({ default: BudgetHolderCommittedBudgetPage })),
);
const BudgetHolderExceptionalBudgetPage = lazy(() =>
  import('../../pages/BudgetHolderExceptionalBudgetPage.tsx').then(({ BudgetHolderExceptionalBudgetPage }) => ({ default: BudgetHolderExceptionalBudgetPage })),
);
const ReportsPage = lazy(() =>
  import('../../pages/ReportsPage.tsx').then(({ ReportsPage }) => ({ default: ReportsPage })),
);
const ModulePage = lazy(() =>
  import('../../pages/ModulePage.tsx').then(({ ModulePage }) => ({ default: ModulePage })),
);
const UsersPermissionsPage = lazy(() =>
  import('../../pages/Users&Permissions.tsx'),
);
const CreateRequisitionPage = lazy(() =>
  import('../../pages/requisitions/CreateRequisitionPage.tsx').then(({ CreateRequisitionPage }) => ({ default: CreateRequisitionPage })),
);
const PersonalSettingsPage = lazy(() =>
  import('../../pages/PersonalSettings.tsx').then(({ PersonalSettingsPage }) => ({ default: PersonalSettingsPage })),
);
const CatalogueSelectionPage = lazy(() =>
  import('../../pages/CatalogueSelectionPage.tsx').then(({ CatalogueSelectionPage }) => ({ default: CatalogueSelectionPage })),
);
const RequestsPage = lazy(() =>
  import('../../pages/RequestsPage.tsx').then(({ RequestsPage }) => ({ default: RequestsPage })),
);
const ProcurementRequisitionsPage = lazy(() =>
  import('../../pages/ProcurementRequisitionsPage.tsx').then(({ ProcurementRequisitionsPage }) => ({ default: ProcurementRequisitionsPage })),
);
const ProcurementConfigurationPage = lazy(() =>
  import('../../pages/ProcurementConfigurationPage.tsx').then(({ ProcurementConfigurationPage }) => ({ default: ProcurementConfigurationPage })),
);
const ProcurementContractsPage = lazy(() =>
  import('../../pages/ProcurementContractsPage.tsx').then(({ ProcurementContractsPage }) => ({ default: ProcurementContractsPage })),
);
const PurchaseOrdersPage = lazy(() =>
  import('../../pages/PurchaseOrdersPage.tsx').then(({ PurchaseOrdersPage }) => ({ default: PurchaseOrdersPage })),
);
const PurchaseOrderTrackingPage = lazy(() =>
  import('../../pages/PurchaseOrderTrackingPage.tsx').then(({ PurchaseOrderTrackingPage }) => ({ default: PurchaseOrderTrackingPage })),
);
const RequestDetailsPage = lazy(() =>
  import('../../pages/RequestDetailsPage.tsx'),
);
const DeliveryDetailsPage = lazy(() =>
  import('../../pages/DeliveryDetailsPage.tsx').then(({ DeliveryDetailsPage }) => ({ default: DeliveryDetailsPage })),
);
const DraftsPage = lazy(() =>
  import('../../pages/DraftsPage.tsx'),
);
const SourcingDraftsPage = lazy(() =>
  import('../../pages/SourcingDraftsPage.tsx'),
);
const ExecutiveDashboardPage = lazy(() =>
  import('../../pages/ExecutiveDashboardPage.tsx').then(({ ExecutiveDashboardPage }) => ({ default: ExecutiveDashboardPage })),
);
const CfoApprovalModulePage = lazy(() =>
  import('../../pages/CfoApprovalModulePage.tsx').then(({ CfoApprovalModulePage }) => ({ default: CfoApprovalModulePage })),
);
const CfoSchoolApprovalsPage = lazy(() =>
  import('../../pages/CfoSchoolApprovalsPage.tsx').then(({ CfoSchoolApprovalsPage }) => ({ default: CfoSchoolApprovalsPage })),
);
const BudgetHolderDepartmentApprovalsPage = lazy(() =>
  import('../../pages/BudgetHolderDepartmentApprovalsPage.tsx').then(({ BudgetHolderDepartmentApprovalsPage }) => ({ default: BudgetHolderDepartmentApprovalsPage })),
);
const CfoVerificationReviewsPage = lazy(() =>
  import('../../pages/CfoVerificationReviewsPage.tsx').then(({ CfoVerificationReviewsPage }) => ({ default: CfoVerificationReviewsPage })),
);
const CfoInvoiceVerificationPage = lazy(() =>
  import('../../pages/CfoInvoiceVerificationPage.tsx').then(({ CfoInvoiceVerificationPage }) => ({ default: CfoInvoiceVerificationPage })),
);
const CfoApprovalQueuePage = lazy(() =>
  import('../../pages/CfoApprovalQueuePage.tsx').then(({ CfoApprovalQueuePage }) => ({ default: CfoApprovalQueuePage })),
);
const CfoConfigurationApprovalsPage = lazy(() =>
  import('../../pages/CfoConfigurationApprovalsPage.tsx').then(({ CfoConfigurationApprovalsPage }) => ({ default: CfoConfigurationApprovalsPage })),
);
const CfoBudgetOversightPage = lazy(() =>
  import('../../pages/CfoBudgetOversightPage.tsx').then(({ CfoBudgetOversightPage }) => ({ default: CfoBudgetOversightPage })),
);
const CfoPurchaseOrdersPage = lazy(() =>
  import('../../pages/CfoPurchaseOrdersPage.tsx').then(({ CfoPurchaseOrdersPage }) => ({ default: CfoPurchaseOrdersPage })),
);
const CfoSupplierAwardsPage = lazy(() =>
  import('../../pages/CfoSupplierAwardsPage.tsx').then(({ CfoSupplierAwardsPage }) => ({ default: CfoSupplierAwardsPage })),
);
const FinanceDashboardPage = lazy(() =>
  import('../../pages/FinanceDashboardPage.tsx').then(({ FinanceDashboardPage }) => ({ default: FinanceDashboardPage })),
);
const BudgetHolderDashboardPage = lazy(() =>
  import('../../pages/BudgetHolderDashboardPage.tsx').then(({ BudgetHolderDashboardPage }) => ({ default: BudgetHolderDashboardPage })),
);
const FinanceAllocatedBudgetPage = lazy(() =>
  import('../../pages/FinanceAllocatedBudgetPage.tsx').then(({ FinanceAllocatedBudgetPage }) => ({ default: FinanceAllocatedBudgetPage })),
);
const FinanceBudgetAvailabilityPage = lazy(() =>
  import('../../pages/FinanceBudgetAvailabilityPage.tsx').then(({ FinanceBudgetAvailabilityPage }) => ({ default: FinanceBudgetAvailabilityPage })),
);
const FinanceApprovalsPage = lazy(() =>
  import('../../pages/FinanceApprovalsPage.tsx').then(({ FinanceApprovalsPage }) => ({ default: FinanceApprovalsPage })),
);
const FinanceRequestReviewPage = lazy(() =>
  import('../../pages/FinanceRequestReviewPage.tsx').then(({ FinanceRequestReviewPage }) => ({ default: FinanceRequestReviewPage })),
);
const RequestReviewPage = lazy(() =>
  import('../../pages/FinanceRequestReviewPage.tsx').then(({ RequestReviewPage }) => ({ default: RequestReviewPage })),
);
const FinanceFinancialCodingPage = lazy(() =>
  import('../../pages/FinanceFinancialCodingPage.tsx').then(({ FinanceFinancialCodingPage }) => ({ default: FinanceFinancialCodingPage })),
);
const PaymentConfirmationPage = lazy(() =>
  import('../../pages/PaymentConfirmationPage.tsx').then(({ PaymentConfirmationPage }) => ({ default: PaymentConfirmationPage })),
);
const SingleSourceProcurementPage = lazy(() =>
  import('../../pages/SingleSourceProcurementPage.tsx').then(({ SingleSourceProcurementPage }) => ({ default: SingleSourceProcurementPage })),
);
const BidEvaluationPage = lazy(() =>
  import('../../pages/BidEvaluationPage.tsx').then(({ BidEvaluationPage }) => ({ default: BidEvaluationPage })),
);
const ExternalApprovalsPage = lazy(() =>
  import('../../pages/ExternalApprovalsPage.tsx').then(({ ExternalApprovalsPage }) => ({ default: ExternalApprovalsPage })),
);
const BoardApprovalsPage = lazy(() =>
  import('../../pages/board/BoardApprovalsPage.tsx').then(({ BoardApprovalsPage }) => ({ default: BoardApprovalsPage })),
);
const BoardAuditTrailPage = lazy(() =>
  import('../../pages/board/BoardAuditTrailPage.tsx').then(({ BoardAuditTrailPage }) => ({ default: BoardAuditTrailPage })),
);
const BoardRequestReviewPage = lazy(() =>
  import('../../pages/board/BoardRequestReviewPage.tsx').then(({ BoardRequestReviewPage }) => ({ default: BoardRequestReviewPage })),
);
const ProcurementReportsPage = lazy(() =>
  import('../../pages/ProcurementReportsPage.tsx').then(({ ProcurementReportsPage }) => ({ default: ProcurementReportsPage })),
);
const ArchiveManagementPage = lazy(() =>
  import('../../pages/ArchiveManagementPage.tsx').then(({ ArchiveManagementPage }) => ({ default: ArchiveManagementPage })),
);
const SupplierQuotationsPage = lazy(() =>
  import('../../pages/procurement/SupplierQuotationsPage.tsx').then(({ SupplierQuotationsPage }) => ({ default: SupplierQuotationsPage })),
);
const SupplierEvaluationPage = lazy(() =>
  import('../../pages/procurement/SupplierEvaluationPage.tsx').then(({ SupplierEvaluationPage }) => ({ default: SupplierEvaluationPage })),
);
const SupplierMyQuotationsPage = lazy(() =>
  import('../../pages/SupplierMyQuotationsPage.tsx').then(({ SupplierMyQuotationsPage }) => ({ default: SupplierMyQuotationsPage })),
);
const SupplierMessagesPage = lazy(() =>
  import('../../pages/SupplierMessagesPage.tsx').then(({ SupplierMessagesPage }) => ({ default: SupplierMessagesPage })),
);
const SupplierCompanyProfilePage = lazy(() =>
  import('../../pages/SupplierCompanyProfilePage.tsx').then(({ SupplierCompanyProfilePage }) => ({ default: SupplierCompanyProfilePage })),
);
const SupplierDocumentsPage = lazy(() =>
  import('../../pages/SupplierDocumentsPage.tsx').then(({ SupplierDocumentsPage }) => ({ default: SupplierDocumentsPage })),
);
const SupplierPurchaseOrdersPage = lazy(() =>
  import('../../pages/SupplierPurchaseOrdersPage.tsx').then(({ SupplierPurchaseOrdersPage }) => ({ default: SupplierPurchaseOrdersPage })),
);
const SupplierContractsAwardsPage = lazy(() =>
  import('../../pages/SupplierContractsAwardsPage.tsx').then(({ SupplierContractsAwardsPage }) => ({ default: SupplierContractsAwardsPage })),
);
const SupplierDeliveriesPage = lazy(() =>
  import('../../pages/SupplierDeliveriesPage.tsx').then(({ SupplierDeliveriesPage }) => ({ default: SupplierDeliveriesPage })),
);
const SupplierInvoicesPaymentsPage = lazy(() =>
  import('../../pages/SupplierInvoicesPaymentsPage.tsx').then(({ SupplierInvoicesPaymentsPage }) => ({ default: SupplierInvoicesPaymentsPage })),
);
const SupplierOpportunitiesPage = lazy(() =>
  import('../../pages/SupplierOpportunitiesPage.tsx').then(({ SupplierOpportunitiesPage }) => ({ default: SupplierOpportunitiesPage })),
);
const ProcurementDeliveriesPage = lazy(() =>
  import('../../pages/ProcurementDeliveriesPage.tsx').then(({ ProcurementDeliveriesPage }) => ({ default: ProcurementDeliveriesPage })),
);
const StoreManagerDashboard = lazy(() =>
  import('../../pages/StoreManagerDashboard.tsx').then(({ StoreManagerDashboard }) => ({ default: StoreManagerDashboard })),
);
const StoreManagerModulePage = lazy(() =>
  import('../../pages/StoreManagerModulePage.tsx').then(({ StoreManagerModulePage }) => ({ default: StoreManagerModulePage })),
);
const AuditorWorkspace = lazy(() =>
  import('../../pages/auditor/AuditorWorkspace.tsx').then(({ AuditorWorkspace }) => ({ default: AuditorWorkspace })),
);
const OversightIssues = lazy(() =>
  import('../../pages/auditor/OversightIssues.tsx').then(({ OversightIssues }) => ({ default: OversightIssues })),
);

function WorkspacePageBoundary({ children, ...props }: ComponentProps<typeof ErrorBoundary>) {
  return (
    <ErrorBoundary {...props}>
      <Suspense fallback={<p role="status" className="p-4 text-sm">Loading page...</p>}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}

export function AdminApp({
  authenticatedAccess,
  sessionUser,
}: {
  authenticatedAccess: NonNullable<ReturnType<typeof accessProfileForRoles>>;
  sessionUser?: CurrentSessionUser | null;
}) {
  const now = useCurrentTime();
  const rolePreview = useRolePreview();
  const access = authenticatedAccess;
  const staffApi = useApiCollection<{
    id: number;
    full_name: string;
    email: string;
    role: string | null;
    status: string;
  }>('/api/users/', access.id === 'system-admin');
  const assignUsers: User[] = staffApi.records.map((item) => ({
    id: String(item.id),
    name: item.full_name,
    email: item.email,
    role: item.role || 'Unassigned',
    status:
      item.status === 'active' ? 'Active' : item.status === 'pending' ? 'Pending' : 'Inactive',
    initials: item.full_name
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase(),
    time: '',
    color: 'purple',
  }));
  const [staffRevision, setStaffRevision] = useState(0);
  const [financeReportsRefresh, setFinanceReportsRefresh] = useState(0);
  // Re-renders so Request Review re-reads its `?status=` filter after it is cleared.
  const [, setReviewFilterRevision] = useState(0);
  const mainRef = useRef<HTMLElement>(null);
  const { dark, toggleTheme } = useThemePreference();
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [nonCatalogueRequestOpen, setNonCatalogueRequestOpen] = useState(false);
  const [reportIssueOpen, setReportIssueOpen] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [budgetTab, setBudgetTab] = useState(
    access.id === 'budget-holder' ? 'Allocated Budget' : 'Available Budget',
  );
  const [budgetToolbarActions, setBudgetToolbarActions] = useState<BudgetToolbarActions | null>(
    null,
  );
  const campusApi = useApiCollection<CampusApiRecord>(
    '/api/campuses/',
    access.id === 'system-admin',
  );
  const {
    data: loadedData,
    loading,
    error,
    days,
    assignRole,
    reload,
  } = useDashboard(access.id === 'system-admin');
  const data = loadedData ?? emptyDashboard;
  const { toast, notify } = useToast();
  const { language, setLanguage } = useLanguagePreference();
  const [orderRequisitionId, setOrderRequisitionId] = useState<number | null>(null);
  const navigation = useAdminNavigation({
    access,
    rolePreview,
    reload,
    notify,
    closeSidebar: () => setSidebar(false),
  });
  const {
    selectedRequestId,
    setSelectedRequestId,
    selectedDeliveryRequisitionId,
    page,
    setPage,
    approvalRequestId,
    configurationChangeId,
    sourcingDraftId,
    setSourcingDraftId,
    sourcingDraftRoute,
    setSourcingDraftRoute,
    procurementSection,
    setProcurementSection,
    procurementWorkflowStage,
    procurementRequisitionId,
    navigate,
    openConfigurationChange,
    navigateProcurementStage,
    openRequest,
    openBudgetApprovalRequest,
    openNewRequisition,
    openDraft,
    openReturnedRequisition,
    closeRequisitionPage,
    openDelivery,
    returnToRequests,
  } = navigation;

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [page, selectedRequestId, selectedDeliveryRequisitionId]);

  // Sidebar and page-finder navigation. Announced so a workspace can close an open detail view
  // even when the destination is the page already shown.
  const shellNavigate = (destination: string) => {
    window.dispatchEvent(new CustomEvent(SHELL_NAVIGATE_EVENT, { detail: destination }));
    navigate(destination);
  };

  const navigationItems = navigationForAccess(access.pages);
  const requestItems = requestNavigationForAccess(access.pages).map((item) => ({
    ...item,
    displayLabel:
      access.id === 'procurement-officer' && item.label === 'Requests' ? 'My Requests' : item.label,
  }));

  if (access.id === 'department-head') {
    return (
      <AccessProvider value={{ profile: access, isDevelopmentPreview: false }}>
        <DepartmentHeadPreviewContext.Provider value={null}>
          <DepartmentHeadWorkspace sessionUser={sessionUser} />
        </DepartmentHeadPreviewContext.Provider>
      </AccessProvider>
    );
  }

  return (
    <AccessProvider value={{ profile: access, isDevelopmentPreview: false }}>
      <CurrentSessionContext.Provider value={sessionUser ?? null}>
        <ConfigurationProvider enabled={access.id === 'system-admin'}>
          <AppShell
            dark={dark}
            sidebar={{
              // Department approvals is a tab of the Budget Holder's Approvals page.
              page:
                access.id === 'budget-holder' && page === 'Department approvals'
                  ? 'Approval queue'
                  : page,
              dark,
              sidebar,
              navigate: shellNavigate,
              setSidebar,
              toggleTheme,
              items: navigationItems,
              requestItems,
              showDashboard: access.pages.includes('Dashboard'),
              role: access.id,
              profileName: data.profile.name,
              profileRole: access.label,
              showCreateRequisition: can(access, 'createRequisition'),
              onCreateRequisition: openNewRequisition,
              onNeedHelp: () => setReportIssueOpen(true),
            }}
            header={{
              onCheckoutCart: openNewRequisition,
              onCreateRequest: openNewRequisition,
              data,
              navigate: shellNavigate,
              onOpenRequest: openRequest,
              onOpenApprovalRequest: openBudgetApprovalRequest,
              onOpenDelivery: openDelivery,
              onOpenConfigurationChange: openConfigurationChange,
              openSidebar: () => setSidebar(true),
              previewAction: null,
              action:
                access.id === 'supplier' ? (
                  <button
                    type="button"
                    className="icon-button header-create-request"
                    aria-label="New quotation"
                    title="New quotation"
                    onClick={() => {
                      sessionStorage.setItem('supplier-new-quotation', 'true');
                      window.dispatchEvent(new Event('supplier:new-quotation'));
                      navigate('Opportunities / RFQs');
                    }}
                  >
                    <LuFilePlus2 size={22} aria-hidden="true" />
                  </button>
                ) : null,
            }}
            overlays={
              <>
                {modal && loadedData && (
                  <AssignRoleDialog
                    users={assignUsers}
                    roles={data.roles}
                    onClose={() => setModal(false)}
                    onAssign={async (userId, roleId) => {
                      await assignRole(userId, roleId);
                      staffApi.reload();
                      setStaffRevision((value) => value + 1);
                      setModal(false);
                      notify('Role assigned successfully');
                    }}
                  />
                )}
                <NonCatalogueRequestForm
                  open={nonCatalogueRequestOpen}
                  dark={dark}
                  ownerScoped={access.id === 'store-manager'}
                  onClose={() => setNonCatalogueRequestOpen(false)}
                  onSubmitted={() => {
                    setNonCatalogueRequestOpen(false);
                    notify('Non-catalogue requisition submitted to Finance');
                    navigate('Requests');
                  }}
                />
                {toast && (
                  // A <p>, not a <div>: the shell's `.app > div` layout rule would stretch it to full height.
                  <p
                    role={toast.type === 'error' ? 'alert' : 'status'}
                    className={`toast toast-${toast.type}`}
                  >
                    {toast.type === 'error' ? (
                      <LuTriangleAlert size={19} aria-hidden="true" />
                    ) : (
                      <LuCircleCheck size={19} aria-hidden="true" />
                    )}
                    {toast.message}
                  </p>
                )}
              </>
            }
          >
            <main
              ref={mainRef}
              className={`workspace-main w-full ${page === 'Create Requisition' ? 'create-requisition-workspace' : ''} ${page !== 'Create Requisition' && access.id === 'finance' ? 'role-spacing-finance' : page !== 'Create Requisition' && access.id === 'budget-holder' ? 'role-spacing-budget-holder' : ''} ${page === 'Dashboard' || page === 'My Drafts' || page === 'Return request' || page === 'Create Requisition' ? '' : 'uniform-page'}`}
            >
              {/* Phase 3c-1: a page that crashes shows a message here; the sidebar and header keep working. */}
              <WorkspacePageBoundary
                resetKeys={[page, selectedRequestId, selectedDeliveryRequisitionId]}
                fallback={({ reset }) => (
                  <PageErrorFallback reset={reset} onGoHome={() => navigate(access.landingPage)} />
                )}
              >
                {access.id === 'budget-holder' &&
                  (page === 'Approval queue' || page === 'Department approvals') && (
                    <nav
                      className="mb-5 flex flex-wrap border-b border-line"
                      aria-label="Approval sections"
                    >
                      {(
                        [
                          ['Approval queue', 'Request approvals'],
                          ['Department approvals', 'Department approvals'],
                        ] as const
                      ).map(([target, label]) => (
                        <button
                          key={target}
                          type="button"
                          aria-current={page === target ? 'page' : undefined}
                          className={`border-b-2 px-4 py-3 text-sm font-semibold ${page === target ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`}
                          onClick={() => {
                            if (page !== target) navigate(target);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </nav>
                  )}
                {page === 'Approval queue' && access.id === 'budget-holder' && (
                  <OrganisationApprovalRequests excludeDepartments />
                )}
                {access.id === 'budget-holder' && page === 'Budget availability' && (
                  <BudgetSubmissions author />
                )}
                {access.id !== 'contract-officer' &&
                  !selectedRequestId &&
                  // Board pages draw their own headers; only Reports uses this shared one.
                  !(access.id === 'board-member' && page !== 'Reports') &&
                  // The Internal Auditor workspace draws its own headers.
                  access.id !== 'internal-auditor' &&
                  // So does the CFO's and board's read-only Audit issues page.
                  !(
                    (access.id === 'cfo' || access.id === 'board-member') &&
                    page === 'Audit issues'
                  ) &&
                  !(access.id === 'system-admin' && isConfigurationPage(page)) &&
                  !(access.id === 'system-admin' && page === 'Reports') &&
                  page !== 'External Approvals' &&
                  !(access.id === 'finance' && page === 'Payments') &&
                  !(access.id === 'finance' && page === 'Audit trail') &&
                  !(access.id === 'budget-holder' && page === 'Audit Trail') &&
                  page !== 'Requests' &&
                  !(access.id === 'finance' && page === 'Request review') &&
                  !(access.id === 'cfo' && page === 'Approval') &&
                  page !== 'Bid Evaluation' &&
                  page !== 'Dashboard' &&
                  page !== 'Executive Dashboard' &&
                  page !== 'School approvals' &&
                  page !== 'Department approvals' &&
                  page !== 'Catalogue approvals' &&
                  page !== 'Finance Dashboard' &&
                  page !== 'Financial coding' &&
                  page !== 'Approval queue' &&
                  page !== 'Review Requests' &&
                  !(access.id === 'finance' && page === 'Budget availability') &&
                  !(access.id === 'budget-holder' && page === 'Budget availability') &&
                  !(
                    access.id === 'cfo' &&
                    (page === 'Configuration approvals' ||
                      page === 'Budget utilization' ||
                      page === 'Audit trail' ||
                      page === 'Purchase orders' ||
                      page === 'Supplier awards' ||
                      page === 'Verification reviews' ||
                      page === 'Supplier invoices')
                  ) &&
                  !(
                    access.id === 'budget-holder' &&
                    [
                      'Approve request',
                      'Reject request',
                      'Approval queue',
                      'Review Requests',
                      'Incoming requests',
                      'Review request',
                      'Configuration approvals',
                    ].includes(page)
                  ) &&
                  !(access.id === 'budget-holder' && page === 'Purchase orders') &&
                  !(access.id === 'procurement-officer' && page === 'Requisitions') &&
                  page !== 'Return request' &&
                  page !== 'Support & activity' &&
                  page !== 'Users & Permissions' &&
                  page !== 'System settings' &&
                  page !== 'Personal settings' &&
                  page !== 'Item Categorization' &&
                  page !== 'Notifications' &&
                  !(access.id === 'system-admin' && page === 'Archive & retention') &&
                  page !== 'My Drafts' &&
                  page !== 'Create Requisition' &&
                  page !== 'Create Purchase Order' &&
                  page !== 'Create Contract' &&
                  page !== 'Purchase Order Tracking' &&
                  page !== 'Deliveries' &&
                  page !== 'Contracts' &&
                  page !== 'Sourcing & RFQs' &&
                  page !== 'Supplier Evaluation' &&
                  page !== 'Supplier Quotations' &&
                  !(access.id === 'supplier' && page === 'Messages') &&
                  !(access.id === 'supplier' && page === 'My Quotations') &&
                  !(
                    access.id === 'supplier' &&
                    ['Opportunities / RFQs', 'Opportunities'].includes(page)
                  ) &&
                  !(access.id === 'supplier' && page === 'Company Profile') &&
                  !(access.id === 'supplier' && page === 'Supporting Documents') &&
                  !(
                    access.id === 'supplier' &&
                    (page === 'Contracts / Awards' || page === 'Contracts & Awards')
                  ) &&
                  !(access.id === 'supplier' && page === 'Invoices & Payments') &&
                  !(access.id === 'supplier' && page === 'Supplier Requisition Details') &&
                  page !== 'Purchase Orders' &&
                  (access.id !== 'procurement-officer' || page !== 'Reports') &&
                  page !== 'Supplier Management' &&
                  access.id !== 'store-manager' && (
                    <div
                      className={`${page === 'Reports' && (access.id === 'finance' || access.id === 'cfo' || access.id === 'budget-holder') ? 'mb-2' : 'mb-5'} flex flex-wrap items-center justify-between gap-4`}
                    >
                      {access.id !== 'system-admin' && (
                        <div>
                          <h1>
                            {page === 'Supplier Management' ||
                            (page === 'Procurement configuration' &&
                              procurementSection === 'Supplier management & registry')
                              ? 'Supplier Management'
                              : page}
                          </h1>
                          <p>
                            {page === 'Supplier Management' ||
                            (page === 'Procurement configuration' &&
                              procurementSection === 'Supplier management & registry')
                              ? 'Registered suppliers and compliance status.'
                              : page === 'Procurement configuration'
                                ? 'Maintain catalogue records, categories and registered suppliers.'
                                : page === 'Organisations'
                                  ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                                  : page === 'Financial years'
                                    ? 'Set the financial periods used for budgets and allocations.'
                                    : page === 'Budget controls'
                                      ? 'Configure controls for spending and budget management.'
                                      : page === 'Reports' &&
                                          (access.id === 'finance' || access.id === 'cfo')
                                        ? 'Generate and export financial procurement reports.'
                                        : page === 'Reports' && access.id === 'budget-holder'
                                          ? 'Generate and export budget and approval reports for your departments.'
                                          : page === 'Reports' && access.id === 'board-member'
                                            ? 'Monitor procurement activity, high-value awards and decisions.'
                                            : 'Manage your school administration workspace.'}
                          </p>
                        </div>
                      )}
                      {page === 'Reports' &&
                      (access.id === 'finance' ||
                        access.id === 'cfo' ||
                        access.id === 'budget-holder') ? (
                        <div className="flex flex-col items-end gap-1 text-xs text-muted">
                          <span>{formatDateTime(new Date(now))} EAT</span>
                          <button
                            type="button"
                            className="report-link inline-flex items-center gap-1"
                            onClick={() => setFinanceReportsRefresh((value) => value + 1)}
                          >
                            <LuRefreshCw size={13} /> Refresh
                          </button>
                        </div>
                      ) : (
                        access.id !== 'supplier' &&
                        page !== 'Organisations' &&
                        page !== 'Support & activity' &&
                        page !== 'My Drafts' &&
                        page !== 'Reports' && (
                          <button
                            className="primary-button inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={
                              page !== 'Procurement configuration' &&
                              page !== 'Supplier Management' &&
                              (!loadedData || !assignUsers.length || !data.roles.length)
                            }
                            onClick={() =>
                              page === 'Procurement configuration' || page === 'Supplier Management'
                                ? setProcurementCreateRequest((request) => request + 1)
                                : setModal(true)
                            }
                          >
                            {page === 'Procurement configuration' ||
                            page === 'Supplier Management' ? (
                              <LuPlus size={18} aria-hidden="true" />
                            ) : (
                              <LuUserRoundPlus size={18} aria-hidden="true" />
                            )}
                            {page === 'Procurement configuration' || page === 'Supplier Management'
                              ? procurementSection === 'Categories'
                                ? 'Add category'
                                : page === 'Supplier Management' ||
                                    procurementSection === 'Supplier management & registry'
                                  ? 'Register Supplier'
                                  : 'Add item'
                              : 'Assign a role'}
                          </button>
                        )
                      )}
                    </div>
                  )}
                {(access.id === 'finance' || access.id === 'budget-holder') &&
                  (page === 'Budget availability' ||
                    (access.id === 'finance' && page === 'Financial coding')) && (
                    <div className="mb-5 flex flex-wrap items-end gap-2 border-b border-line">
                      <nav className="flex flex-wrap" aria-label="Budget sections" role="tablist">
                        {[
                          'Allocated Budget',
                          ...(access.id === 'finance' ? [] : ['Committed Budget']),
                          'Available Budget',
                          ...(access.id === 'budget-holder'
                            ? ['Exceptional Budget']
                            : ['Cost Centre']),
                        ].map((tab) => {
                          const active =
                            tab === 'Cost Centre'
                              ? access.id === 'finance' && page === 'Financial coding'
                              : page === 'Budget availability' && budgetTab === tab;
                          return (
                            <button
                              key={tab}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              className={`border-b-2 px-4 py-3 text-sm font-semibold ${active ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`}
                              onClick={() => {
                                if (tab === 'Cost Centre' && access.id === 'finance')
                                  navigate('Financial coding');
                                else {
                                  setBudgetTab(tab);
                                  if (page === 'Financial coding') navigate('Budget availability');
                                }
                              }}
                            >
                              {tab}
                            </button>
                          );
                        })}
                      </nav>
                      {access.id === 'budget-holder' &&
                        page === 'Budget availability' &&
                        budgetToolbarActions && (
                          <div className="ml-auto flex items-center gap-2 pb-2">
                            {budgetToolbarActions.refresh && (
                              <button
                                type="button"
                                disabled={budgetToolbarActions.refreshing}
                                onClick={budgetToolbarActions.refresh}
                                className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-content disabled:opacity-50"
                              >
                                <LuRefreshCw size={14} aria-hidden="true" />
                                Refresh
                              </button>
                            )}
                            {budgetToolbarActions.exportCsv && (
                              <button
                                type="button"
                                disabled={budgetToolbarActions.exportDisabled}
                                onClick={budgetToolbarActions.exportCsv}
                                className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-content disabled:opacity-50"
                              >
                                <LuDownload size={14} aria-hidden="true" />
                                Export
                              </button>
                            )}
                          </div>
                        )}
                    </div>
                  )}
                {access.id === 'internal-auditor' && AUDITOR_PAGES.includes(page) ? (
                  <AuditorWorkspace page={page} navigate={navigate} notify={notify} />
                ) : page === 'Create Requisition' ? (
                  <CreateRequisitionPage
                    key={window.location.pathname + window.location.search}
                    dark={dark}
                    draftId={
                      Number(
                        window.location.pathname.match(/^\/requisitions\/(\d+)\/edit$/)?.[1],
                      ) || undefined
                    }
                    startAtReview={
                      new URLSearchParams(window.location.search).get('step') === 'review'
                    }
                    ownerScoped={access.id === 'store-manager'}
                    onCancel={closeRequisitionPage}
                    onBackToRequests={() =>
                      navigate(access.pages.includes('Requests') ? 'Requests' : 'My Drafts')
                    }
                    confirmationBackLabel={
                      access.pages.includes('Requests') ? 'Back to requests' : 'Back to drafts'
                    }
                    onSubmitted={
                      access.pages.includes('Requests')
                        ? (requestId) => {
                            window.dispatchEvent(
                              new CustomEvent('greenhill:records-changed', {
                                detail: { path: '/api/requisitions/' },
                              }),
                            );
                            navigate('Requests');
                            if (requestId) openRequest(requestId);
                            notify('Requisition submitted successfully');
                          }
                        : undefined
                    }
                    onDraftSaved={(draftId, status) => {
                      window.dispatchEvent(
                        new CustomEvent('greenhill:records-changed', {
                          detail: { path: '/api/requisitions/' },
                        }),
                      );
                      if (status === 'RETURNED_FOR_REVISION') {
                        notify(`Returned requisition REQ-${draftId} changes saved`);
                        navigate('Requests');
                        return;
                      }
                      notify(`Draft ${draftId} saved successfully`);
                      navigate('My Drafts');
                    }}
                  />
                ) : selectedDeliveryRequisitionId !== null ? (
                  <DeliveryDetailsPage
                    requisitionId={selectedDeliveryRequisitionId}
                    onBack={returnToRequests}
                    onViewRequest={openRequest}
                  />
                ) : selectedRequestId !== null && access.id === 'board-member' ? (
                  <BoardRequestReviewPage
                    key={selectedRequestId}
                    requestId={selectedRequestId}
                    onBack={returnToRequests}
                  />
                ) : selectedRequestId !== null ? (
                  <RequestDetailsPage
                    requestId={String(selectedRequestId)}
                    onBack={returnToRequests}
                    onEditReturned={openReturnedRequisition}
                    onNewRequest={
                      can(access, 'createRequisition')
                        ? () => {
                            setSelectedRequestId(null);
                            openNewRequisition();
                          }
                        : undefined
                    }
                    canReview={can(access, 'reviewRequests')}
                    canReturn={false}
                    sharedRequestAccess={access.id === 'finance'}
                    requesterView={access.id !== 'finance'}
                    withoutAuth={false}
                    showTrackingApprovalHistory={access.id === 'finance'}
                  />
                ) : access.id === 'board-member' &&
                  (page === 'Board approvals' || page === 'Board exceptions') ? (
                  <BoardApprovalsPage
                    onReviewRequest={openRequest}
                    exceptionsOnly={page === 'Board exceptions'}
                    dark={dark}
                  />
                ) : access.id === 'board-member' && page === 'Audit trail' ? (
                  <BoardAuditTrailPage onOpenRequest={openRequest} />
                ) : (access.id === 'cfo' || access.id === 'board-member') &&
                  page === 'Audit issues' ? (
                  <OversightIssues onOpenRequest={openRequest} />
                ) : page === 'Requests' ? (
                  <RequestsPage
                    onViewRequest={openRequest}
                    requestTitle={
                      access.id === 'budget-holder' || access.id === 'general-user'
                        ? 'My requests'
                        : 'Requests'
                    }
                    financeView={access.id === 'finance'}
                  />
                ) : access.id === 'contract-officer' && page.startsWith('Contract') ? (
                  <ContractOfficerWorkspace key={page} page={page} navigate={navigate} />
                ) : access.id === 'procurement-officer' && (page === 'Contracts' || page === 'Create Contract') ? (
                  <ProcurementContractsPage key={page} navigate={navigate} createMode={page === 'Create Contract'} />
                ) : (access.id === 'budget-holder' || access.id === 'cfo') && page === 'Contracts' ? (
                  <ContractOfficerWorkspace key={page} page={page} navigate={navigate} readOnly />
                ) : access.id === 'system-admin' && page === 'Users & Permissions' ? (
                  <UsersPermissionsPage key={staffRevision} />
                ) : access.id === 'system-admin' && isConfigurationPage(page) ? (
                  <ConfigurationWorkspace key={page} page={page} navigate={navigate} />
                ) : access.id === 'procurement-officer' && page === 'Supplier Management' ? (
                  <ProcurementConfigurationPage
                    key="supplier-management"
                    createRequest={procurementCreateRequest}
                    initialSection="Supplier management & registry"
                    onSectionChange={setProcurementSection}
                  />
                ) : access.id === 'supplier' && page === 'Messages' ? (
                  <SupplierMessagesPage />
                ) : access.id === 'supplier' && page === 'Supplier Requisition Details' ? (
                  <SupplierOpportunitiesPage navigate={navigate} initialScreen="details" />
                ) : access.id === 'supplier' && page === 'Opportunities / RFQs' ? (
                  <SupplierOpportunitiesPage
                    navigate={navigate}
                    initialScreen={
                      sessionStorage.getItem('supplier-new-quotation') === 'true'
                        ? 'new-quote'
                        : 'list'
                    }
                  />
                ) : access.id === 'supplier' && page === 'Company Profile' ? (
                  <SupplierCompanyProfilePage />
                ) : access.id === 'supplier' && page === 'Supporting Documents' ? (
                  <SupplierDocumentsPage key="supplier-supporting-documents" />
                ) : access.id === 'supplier' &&
                  (page === 'Contracts / Awards' || page === 'Contracts & Awards') ? (
                  <SupplierContractsAwardsPage />
                ) : access.id === 'supplier' && page === 'Purchase Orders' ? (
                  <SupplierPurchaseOrdersPage />
                ) : access.id === 'supplier' && page === 'Deliveries' ? (
                  <SupplierDeliveriesPage />
                ) : access.id === 'supplier' && page === 'Invoices & Payments' ? (
                  <SupplierInvoicesPaymentsPage />
                ) : access.id === 'supplier' && page === 'My Quotations' ? (
                  <SupplierMyQuotationsPage />
                ) : access.id === 'system-admin' && page === 'Archive & retention' ? (
                  <ArchiveManagementPage
                    onConfigureRules={() => {
                      try {
                        sessionStorage.setItem('greenhill-admin-area', JSON.stringify({ area: 'services', tab: 'Archive & retention' }));
                      } catch {
                        // Navigation still works if browser session storage is unavailable.
                      }
                      navigate('System settings');
                    }}
                  />
                ) : access.id === 'procurement-officer' && page === 'Supplier Quotations' ? (
                  <SupplierQuotationsPage
                    onBack={() => navigate('Requisitions')}
                    onNavigateStage={(stage) => navigateProcurementStage(stage)}
                  />
                ) : access.id === 'procurement-officer' && page === 'Supplier Evaluation' ? (
                  <SupplierEvaluationPage
                    onBack={() => navigate('Supplier Quotations')}
                    onNavigateStage={(stage) => navigateProcurementStage(stage)}
                  />
                ) : page === 'Sourcing & RFQs' ? (
                  <SingleSourceProcurementPage
                    navigate={navigate}
                    initialDraftId={sourcingDraftId}
                    onViewDrafts={(route) => {
                      setSourcingDraftRoute(route);
                      navigate('My Drafts');
                    }}
                    onInitialDraftBack={() => {
                      setSourcingDraftId(null);
                      navigate('My Drafts');
                    }}
                  />
                ) : access.id === 'procurement-officer' && page === 'Bid Evaluation' ? (
                  <BidEvaluationPage
                    key={`${procurementWorkflowStage ?? 'evaluation'}-${procurementRequisitionId ?? 'list'}`}
                    initialTab={
                      procurementWorkflowStage === 'Award'
                        ? 'award'
                        : procurementWorkflowStage === 'Committee'
                          ? 'committee'
                          : undefined
                    }
                    initialRequisitionId={procurementRequisitionId}
                    onCreatePurchaseOrder={(requisitionId) => {
                      setOrderRequisitionId(requisitionId);
                      navigate('Create Purchase Order');
                    }}
                    onPrepareContract={(requisitionId) => {
                      navigate('Create Contract');
                      // The request lives in the address, so Create Contract opens straight into its form.
                      window.history.replaceState(window.history.state, '', `${window.location.pathname}?request=${requisitionId}`);
                    }}
                  />
                ) : access.id === 'procurement-officer' && page === 'External Approvals' ? (
                  <ExternalApprovalsPage />
                ) : access.id === 'procurement-officer' && page === 'Create Purchase Order' ? (
                  <PurchaseOrdersPage
                    navigate={navigate}
                    createMode
                    initialRequisitionId={orderRequisitionId}
                    onInitialRequisitionHandled={() => setOrderRequisitionId(null)}
                  />
                ) : access.id === 'procurement-officer' && page === 'Purchase Order Tracking' ? (
                  <PurchaseOrderTrackingPage navigate={navigate} />
                ) : access.id === 'procurement-officer' && page === 'Deliveries' ? (
                  <ProcurementDeliveriesPage />
                ) : access.id === 'procurement-officer' && page === 'Purchase Orders' ? (
                  <PurchaseOrdersPage navigate={navigate} />
                ) : access.id === 'finance' && page === 'Catalogue approvals' ? (
                  <FinanceCatalogueApprovalsPage />
                ) : access.id === 'budget-holder' && page === 'Department approvals' ? (
                  <BudgetHolderDepartmentApprovalsPage hideTitle />
                ) : access.id === 'cfo' && page === 'Approval' ? (
                  <CfoApprovalModulePage
                    onOpenConfigurations={() => navigate('Configuration approvals')}
                  />
                ) : access.id === 'cfo' && page === 'School approvals' ? (
                  <CfoSchoolApprovalsPage
                    onOpenSchools={() => navigate('School approvals')}
                    onOpenConfigurations={() => navigate('Configuration approvals')}
                    onBackToApproval={() => navigate('Approval')}
                  />
                ) : access.id === 'cfo' && page === 'Verification reviews' ? (
                  <CfoVerificationReviewsPage />
                ) : access.id === 'cfo' && page === 'Supplier invoices' ? (
                  <CfoInvoiceVerificationPage />
                ) : access.id === 'cfo' && page === 'Configuration approvals' ? (
                  <CfoConfigurationApprovalsPage
                    focusChangeId={configurationChangeId}
                    onOpenSchools={() => navigate('School approvals')}
                    onOpenConfigurations={() => navigate('Configuration approvals')}
                    onBackToApproval={() => navigate('Approval')}
                  />
                ) : access.id === 'budget-holder' && page === 'Configuration approvals' ? (
                  <CfoConfigurationApprovalsPage
                    eyebrow="Budget Holder / Approvals"
                    description="Review cost centre and budget line changes assigned to you."
                    focusChangeId={configurationChangeId}
                  />
                ) : access.id === 'cfo' && page === 'Purchase orders' ? (
                  <CfoPurchaseOrdersPage />
                ) : access.id === 'cfo' && page === 'Supplier awards' ? (
                  <CfoSupplierAwardsPage onOpenPurchaseOrders={() => navigate('Purchase orders')} />
                ) : access.id === 'cfo' && page === 'Budget utilization' ? (
                  <CfoBudgetOversightPage />
                ) : page === 'Executive Dashboard' ? (
                  <ExecutiveDashboardPage
                    isCfo={access.id === 'cfo'}
                    onOpenApprovals={() =>
                      navigate(access.id === 'cfo' ? 'Approval' : 'Approval queue')
                    }
                    onOpenAuditTrail={() => navigate('Audit trail')}
                    onOpenBudget={() => navigate('Budget utilization')}
                    onOpenPurchaseOrders={() => navigate('Purchase orders')}
                  />
                ) : access.id === 'finance' && page === 'Finance Dashboard' ? (
                  <FinanceDashboardPage
                    onOpenApprovals={() => navigate('Approval queue')}
                    onOpenPayments={() => navigate('Payments')}
                  />
                ) : access.id === 'finance' && page === 'Budget availability' ? (
                  budgetTab === 'Allocated Budget' ? (
                    <FinanceAllocatedBudgetPage />
                  ) : (
                    <FinanceBudgetAvailabilityPage onDraftSaved={() => navigate('My Drafts')} />
                  )
                ) : access.id === 'finance' && page === 'Payments' ? (
                  <PaymentConfirmationPage />
                ) : access.id === 'finance' && page === 'Financial coding' ? (
                  <FinanceFinancialCodingPage />
                ) : (access.id === 'finance' || access.id === 'cfo') && page === 'Audit trail' ? (
                  <FinanceAuditTrailPage audience={access.id === 'cfo' ? 'CFO' : 'Finance'} />
                ) : access.id === 'finance' && page === 'Request review' ? (
                  <FinanceRequestReviewPage />
                ) : access.id === 'finance' && page === 'Approval queue' ? (
                  <FinanceApprovalsPage />
                ) : access.id === 'cfo' && page === 'Approval queue' ? (
                  <CfoApprovalQueuePage onBackToApproval={() => navigate('Approval')} />
                ) : access.id === 'budget-holder' && page === 'Review Requests' ? (
                  <RequestReviewPage
                    key={`review-${budgetHolderReviewStatus() ?? 'all'}`}
                    budgetHolder
                    focusRequestId={approvalRequestId}
                    statusFilter={budgetHolderReviewStatus()}
                    onClearStatusFilter={() => {
                      window.history.replaceState(
                        window.history.state,
                        '',
                        window.location.pathname,
                      );
                      setReviewFilterRevision((value) => value + 1);
                    }}
                  />
                ) : access.id === 'budget-holder' && page === 'Approval queue' ? (
                  <RequestReviewPage
                    budgetHolder
                    focusRequestId={approvalRequestId}
                    title="Approvals"
                  />
                ) : access.id === 'budget-holder' && page === 'Incoming requests' ? (
                  <RequestReviewPage budgetHolder title="Incoming requests" />
                ) : access.id === 'budget-holder' && page === 'Review request' ? (
                  <RequestReviewPage
                    budgetHolder
                    focusRequestId={approvalRequestId}
                    openFirstPending
                  />
                ) : access.id === 'budget-holder' &&
                  (page === 'Approve request' ||
                    page === 'Return request' ||
                    page === 'Reject request') ? (
                  <RequestReviewPage
                    key={page}
                    budgetHolder
                    focusRequestId={approvalRequestId}
                    openFirstPending
                    title={page}
                    initialDecision={
                      page === 'Approve request'
                        ? 'approve'
                        : page === 'Return request'
                          ? 'return'
                          : 'reject'
                    }
                    onBackToQueue={() => navigate('Approval queue')}
                  />
                ) : access.id === 'budget-holder' && page === 'Budget availability' ? (
                  budgetTab === 'Allocated Budget' ? (
                    <BudgetHolderAllocatedBudgetPage
                      onToolbarActionsChange={setBudgetToolbarActions}
                    />
                  ) : budgetTab === 'Committed Budget' ? (
                    <BudgetHolderCommittedBudgetPage
                      onToolbarActionsChange={setBudgetToolbarActions}
                    />
                  ) : budgetTab === 'Exceptional Budget' ? (
                    <BudgetHolderExceptionalBudgetPage
                      onToolbarActionsChange={setBudgetToolbarActions}
                    />
                  ) : (
                    <BudgetHolderBudgetAvailabilityPage
                      onOpenExceptionalBudget={() => setBudgetTab('Exceptional Budget')}
                      onToolbarActionsChange={setBudgetToolbarActions}
                    />
                  )
                ) : access.id === 'budget-holder' && page === 'Purchase orders' ? (
                  <BudgetHolderPurchaseOrdersPage />
                ) : access.pages.includes('Requisitions') && page === 'Requisitions' ? (
                  <ProcurementRequisitionsPage
                    onNavigate={navigate}
                    onNavigateStage={navigateProcurementStage}
                    initialWorkflowStage={procurementWorkflowStage ?? undefined}
                  />
                ) : access.id === 'procurement-officer' && page === 'Reports' ? (
                  <ProcurementReportsPage onOpenRequest={openRequest} />
                ) : access.id === 'store-manager' &&
                  [
                    'Inventory & Stock',
                    'Goods Received Notes',
                    'Goods Return Notes',
                    'Purchase Orders',
                    'Reports & Analytics',
                  ].includes(page) ? (
                  <StoreManagerModulePage page={page} navigate={navigate} />
                ) : page === 'Reports' ? (
                  <ReportsPage
                    key={
                      access.id === 'finance' ||
                      access.id === 'cfo' ||
                      access.id === 'budget-holder'
                        ? financeReportsRefresh
                        : 'reports'
                    }
                    audience={
                      access.id === 'finance' || access.id === 'cfo'
                        ? 'finance'
                        : access.id === 'budget-holder'
                          ? 'department_head'
                          : undefined
                    }
                    budgetHolder={access.id === 'budget-holder'}
                  />
                ) : page === 'Item Categorization' ? (
                  <CatalogueSelectionPage
                    canDelete={access.id === 'system-admin'}
                    variant={access.id === 'general-user' ? 'requester' : 'standard'}
                    onOtherRequest={() => setNonCatalogueRequestOpen(true)}
                    onEditDraft={openDraft}
                  />
                ) : page === 'Dashboard' ? (
                  access.id === 'budget-holder' ? (
                    <BudgetHolderDashboardPage
                      onOpenBudgets={(tab) => {
                        setBudgetTab(tab);
                        navigate('Budget availability');
                      }}
                      onOpenRequests={(status) => {
                        navigate('Review Requests');
                        // The filter lives in the address, so the sidebar link always opens every request.
                        if (status)
                          window.history.replaceState(
                            window.history.state,
                            '',
                            `${window.location.pathname}?status=${status}`,
                          );
                      }}
                      onOpenRequest={openBudgetApprovalRequest}
                      onViewRequest={openRequest}
                      onOpenNotifications={() => navigate('Notifications')}
                    />
                  ) : access.id === 'procurement-officer' ? (
                    <ProcurementOfficerDashboard
                      navigate={navigate}
                      onOpenStage={navigateProcurementStage}
                    />
                  ) : access.id === 'store-manager' ? (
                    <StoreManagerDashboard navigate={navigate} />
                  ) : usesNonApproverLayout(access) ? (
                    <NonApproverDashboardPage
                      onViewRequest={openRequest}
                      notice={
                        access.id === 'system-admin' && (loading || error) ? (
                          <DashboardFeedback
                            retryLabel="Retry connection"
                            loading={loading}
                            message={
                              loading
                                ? 'Loading live workspace data...'
                                : 'Live data unavailable: ' +
                                  error +
                                  ' The workspace is showing its empty state until the connection is restored.'
                            }
                            onRetry={error ? reload : undefined}
                          />
                        ) : undefined
                      }
                      data={data}
                      days={days}
                      navigate={navigate}
                    />
                  ) : null
                ) : page === 'Coming soon' ? (
                  <section className="mx-auto mt-16 max-w-2xl rounded-2xl border border-line bg-surface p-8 text-center shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">
                      Role preview
                    </p>
                    <h1 className="mt-3 text-2xl font-bold text-content">
                      {access.label} screens are coming soon
                    </h1>
                    <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted">
                      This role is listed for planning, but its workspace has not been built yet.
                      When its screens are ready, add their pages and capabilities to the shared
                      role profile.
                    </p>
                  </section>
                ) : page === 'My Drafts' ? (
                  access.id === 'procurement-officer' ? (
                    <SourcingDraftsPage
                      initialRoute={sourcingDraftRoute}
                      onBack={() => {
                        setSourcingDraftRoute(null);
                        navigate('Sourcing & RFQs');
                      }}
                      onContinue={(draftId) => {
                        setSourcingDraftId(draftId);
                        navigate('Sourcing & RFQs');
                        window.history.replaceState(
                          { ...window.history.state, sourcingDraftId: draftId },
                          '',
                          window.location.href,
                        );
                      }}
                    />
                  ) : (
                    <DraftsPage onEditDraft={openDraft} canDelete={access.id !== 'store-manager'} />
                  )
                ) : page === 'Personal settings' ? (
                  <PersonalSettingsPage
                    dark={dark}
                    onToggleTheme={toggleTheme}
                    language={language}
                    onLanguageChange={setLanguage}
                    currentUser={{
                      fullName: data.profile.name,
                      role: access.id === 'supplier' ? access.label : undefined,
                    }}
                    onManageAccess={() =>
                      window.location.assign(
                        import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
                          'https://greenhill-auth-frontend2.onrender.com',
                      )
                    }
                  />
                ) : (
                  <ModulePage
                    key={page}
                    page={page}
                    accessPages={access.pages}
                    financeView={access.id === 'finance'}
                    eventRole={
                      access.id === 'finance' ||
                      access.id === 'procurement-officer' ||
                      access.id === 'budget-holder'
                        ? access.id
                        : undefined
                    }
                    data={data}
                    dark={dark}
                    navigate={navigate}
                    onOpenRequest={openRequest}
                    onOpenDelivery={openDelivery}
                    onViewRequest={openRequest}
                    toggleTheme={toggleTheme}
                    procurementCreateRequest={procurementCreateRequest}
                    onProcurementSectionChange={setProcurementSection}
                    onSystemSettingsSaved={notify}
                    onOpenIssue={() => setReportIssueOpen(true)}
                    onSupportReplySent={() => {
                      setPage('Support & activity');
                      notify('Response sent successfully');
                    }}
                  />
                )}
              </WorkspacePageBoundary>
              <footer>
                Greenhill Schools <span>Procurement Management System</span>
              </footer>
            </main>
            {reportIssueOpen && (
              <ReportIssueModal
                available={access.id !== 'store-manager'}
                campuses={campusApi.records.map((item) => item.name)}
                onClose={() => setReportIssueOpen(false)}
                onSubmitted={() => {
                  setReportIssueOpen(false);
                  notify('Issue submitted successfully');
                }}
              />
            )}
          </AppShell>
        </ConfigurationProvider>
      </CurrentSessionContext.Provider>
    </AccessProvider>
  );
}
