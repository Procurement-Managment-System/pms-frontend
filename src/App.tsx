import { ContractOfficerWorkspace } from './pages/ContractOfficerWorkspace.tsx';
import { ProcurementOfficerDashboard } from './pages/ProcurementOfficerDashboard.tsx';
import { OrganisationApprovalRequests } from './pages/NotificationsPage.tsx';
import { FinanceCatalogueApprovalsPage } from './pages/FinanceCatalogueApprovalsPage.tsx';
import { BudgetSubmissions } from './components/budget-holder/BudgetSubmissions.tsx';
import { DashboardFeedback } from './components/admin-dashboard/DashboardFeedback.tsx';
import { DepartmentHeadWorkspace } from './pages/DepartmentHeadWorkspace.tsx';
import { SupplierOnboarding } from './pages/SupplierOnboardingPage.tsx';
import { PmsLoginPage } from './pages/PmsLoginPage.tsx';
import { emptyDashboard } from './data/admin-dashboard/emptyDashboard.ts';
import { request } from './api/client.ts';
import { accessProfileForRoles } from './access/roleProfiles.ts';
import { CurrentSessionContext, type CurrentSessionUser } from './access/CurrentSessionContext.ts';
import type { CampusApiRecord } from './api/organisations/campuses.ts';
import { useApiCollection } from './hooks/useApiCollection.ts';
import { useEffect, useRef, useState } from 'react';
import { LuCircleCheck, LuDownload, LuPlus, LuRefreshCw, LuTriangleAlert, LuUserRoundPlus } from 'react-icons/lu';
import { CreateRequestButton } from './components/layout/CreateRequestButton.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { navigationForAccess, requestNavigationForAccess } from './config/navigation.ts';
import { AssignRoleDialog } from './components/users/AssignRoleDialog.tsx';
import { NonApproverDashboardPage } from './pages/NonApproverDashboardPage.tsx';
import { BudgetHolderPurchaseOrdersPage } from './pages/BudgetHolderPurchaseOrdersPage.tsx';
import { BudgetHolderBudgetAvailabilityPage } from './pages/BudgetHolderBudgetAvailabilityPage.tsx';
import type { BudgetToolbarActions } from './components/budget-holder/BudgetToolbarActions.ts';
import { BudgetHolderAllocatedBudgetPage } from './pages/BudgetHolderAllocatedBudgetPage.tsx';
import { BudgetHolderCommittedBudgetPage } from './pages/BudgetHolderCommittedBudgetPage.tsx';
import { BudgetHolderExceptionalBudgetPage } from './pages/BudgetHolderExceptionalBudgetPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { ModulePage } from './pages/ModulePage.tsx';
import UsersPermissionsPage from './pages/Users&Permissions.tsx';
import { CreateRequisitionPage } from './pages/requisitions/CreateRequisitionPage.tsx';
import { PersonalSettingsPage } from './pages/PersonalSettings.tsx';
import { useDashboard } from './hooks/admin-dashboard/useDashboard.ts';
import { useToast } from './hooks/useToast.ts';
import type { User } from './types';
import { CatalogueSelectionPage } from './pages/CatalogueSelectionPage.tsx';
import { CatalogueCartProvider } from './components/procurement/CatalogueCart.tsx';
import { NonCatalogueRequestForm } from './components/department-head/NonCatalogueRequestForm.tsx';
import { RequestsPage } from './pages/RequestsPage.tsx';
import { ProcurementRequisitionsPage } from './pages/ProcurementRequisitionsPage.tsx';
import { ProcurementConfigurationPage } from './pages/ProcurementConfigurationPage.tsx';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage.tsx';
import { PurchaseOrderTrackingPage } from './pages/PurchaseOrderTrackingPage.tsx';
import RequestDetailsPage from './pages/RequestDetailsPage.tsx';
import { DeliveryDetailsPage } from './pages/DeliveryDetailsPage.tsx';
import './styles/budget-holder/consistency.css';
import DraftsPage from './pages/DraftsPage.tsx';
import SourcingDraftsPage, { type SourcingDraftRoute } from './pages/SourcingDraftsPage.tsx';
import { ReportIssueModal } from './components/activity/ReportIssueModal.tsx';
import { can, roleProfileOptions, usesNonApproverLayout } from './access/roleProfiles.ts';
import { RolePreviewControl } from './access/RolePreviewControl.tsx';
import { DepartmentHeadPreviewContext } from './access/DepartmentHeadPreviewContext.ts';
import { useRolePreview } from './access/useRolePreview.ts';
import { AccessProvider } from './access/AccessContext.tsx';
import { ConfigurationWorkspace, ConfigurationProvider } from './components/system-admin/ConfigurationWorkspace.tsx';
import { isConfigurationPage, normalizeConfigurationPage } from './data/system-admin/navigation.ts';
import { pageForPath, pathForPage } from './app/routes/pagePaths.ts';
import { ErrorBoundary, PageErrorFallback } from './app/errors/index.ts';
import { ExecutiveDashboardPage } from './pages/ExecutiveDashboardPage.tsx';
import { CfoSchoolApprovalsPage } from './pages/CfoSchoolApprovalsPage.tsx';
import { CfoVerificationReviewsPage } from './pages/CfoVerificationReviewsPage.tsx';
import { CfoApprovalQueuePage } from './pages/CfoApprovalQueuePage.tsx';
import { CfoConfigurationApprovalsPage } from './pages/CfoConfigurationApprovalsPage.tsx';
import { CfoPurchaseOrdersPage } from './pages/CfoPurchaseOrdersPage.tsx';
import { CfoBudgetOversightPage } from './pages/CfoBudgetOversightPage.tsx';
import { FinanceDashboardPage } from './pages/FinanceDashboardPage.tsx';
import { BudgetHolderDashboardPage } from './pages/BudgetHolderDashboardPage.tsx';
import { FinanceAllocatedBudgetPage } from './pages/FinanceAllocatedBudgetPage.tsx';
import { FinanceBudgetAvailabilityPage } from './pages/FinanceBudgetAvailabilityPage.tsx';
import { FinanceApprovalsPage } from './pages/FinanceApprovalsPage.tsx';
import { FinanceRequestReviewPage } from './pages/FinanceRequestReviewPage.tsx';
import { FinanceAuditTrailPage } from './pages/FinanceAuditTrailPage.tsx';
import { FinanceFinancialCodingPage } from './pages/FinanceFinancialCodingPage.tsx';
import { BudgetApprovalPage } from './pages/BudgetApprovalPage.tsx';
import { PaymentConfirmationPage } from './pages/PaymentConfirmationPage.tsx';
import { ToastViewport } from './components/layout/ToastViewport.tsx';
import { SingleSourceProcurementPage } from './pages/SingleSourceProcurementPage.tsx';
import { BidEvaluationPage } from './pages/BidEvaluationPage.tsx';
import { EvaluationCommitteeMemberPage } from './pages/EvaluationCommitteePages.tsx';
import { ExternalApprovalReviewPage, ExternalApprovalsPage } from './pages/ExternalApprovalsPage.tsx';
import { ProcurementReportsPage } from './pages/ProcurementReportsPage.tsx';
import { ArchiveManagementPage } from './pages/ArchiveManagementPage.tsx';
import { SupplierQuotationsPage } from './pages/procurement/SupplierQuotationsPage.tsx';
import { SupplierEvaluationPage } from './pages/procurement/SupplierEvaluationPage.tsx';
import { SupplierMyQuotationsPage } from './pages/SupplierMyQuotationsPage.tsx';
import { SupplierMessagesPage } from './pages/SupplierMessagesPage.tsx';
import { SupplierCompanyProfilePage } from './pages/SupplierCompanyProfilePage.tsx';
import { SupplierDocumentsPage } from './pages/SupplierDocumentsPage.tsx';
import { SupplierPurchaseOrdersPage } from './pages/SupplierPurchaseOrdersPage.tsx';
import { SupplierContractsAwardsPage } from './pages/SupplierContractsAwardsPage.tsx';
import { SupplierDeliveriesPage } from './pages/SupplierDeliveriesPage.tsx';
import { SupplierOpportunitiesPage } from './pages/SupplierOpportunitiesPage.tsx';
import { SupplierSolicitationPage } from './pages/SupplierSolicitationPage.tsx';
import { logout } from './services/logout.ts';
import { ProcurementDeliveriesPage } from './pages/ProcurementDeliveriesPage.tsx';
import { ProcurementContractsPage } from './pages/ProcurementContractsPage.tsx';
import { StoreManagerDashboard } from './pages/StoreManagerDashboard.tsx';
import { StoreManagerModulePage } from './pages/StoreManagerModulePage.tsx';

export default function App() {
  const supplierInvitationToken = new URLSearchParams(window.location.search).get('supplierInvitation');
  const supplierOnboarding = new URLSearchParams(window.location.search).has('supplierOnboarding');
  const externalApprovalToken = window.location.pathname.match(/^\/external-approval\/([^/]+)\/?$/)?.[1];
  const committeeEvaluationToken = window.location.pathname.match(/^\/committee-evaluation\/([^/]+)\/?$/)?.[1];

  const isPublicRoute = supplierOnboarding || Boolean(externalApprovalToken) || Boolean(committeeEvaluationToken) || Boolean(supplierInvitationToken);

  const [sessionChecked, setSessionChecked] = useState(false);
  const [sessionUser, setSessionUser] = useState<CurrentSessionUser | null>(null);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    if (isPublicRoute) return;

    const controller = new AbortController();

    void request<{
      authenticated: boolean;
      user: CurrentSessionUser | null;
    }>('/auth/session/', {
      signal: controller.signal,
    })
      .then((session) => {
        if (!controller.signal.aborted) {
          setSessionUser(session.authenticated ? session.user : null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSessionUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSessionChecked(true);
        }
      });

    return () => controller.abort();
  }, [isPublicRoute]);

  if (supplierOnboarding) return <SupplierOnboarding />;
  if (supplierInvitationToken) return <SupplierSolicitationPage token={supplierInvitationToken} />;

  if (externalApprovalToken) {
    return (
      <ExternalApprovalReviewPage
        token={decodeURIComponent(externalApprovalToken)}
      />
    );
  }

  if (committeeEvaluationToken) {
    return <EvaluationCommitteeMemberPage token={decodeURIComponent(committeeEvaluationToken)} />;
  }

  if (!sessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Checking your PMS session...
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <PmsLoginPage
        onLogin={(user) => {
          setSessionUser(user);
          setSessionChecked(true);
        }}
      />
    );
  }

  const access = accessProfileForRoles(sessionUser.roles);

  if (!access) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <section className="max-w-lg rounded-xl border bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Account access not configured
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Your account is authenticated, but no recognized PMS role has
            been assigned. Please contact your system administrator to have
            your access configured.
          </p>
          <button
            className="mt-6 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
            onClick={() => {
              setLogoutError('');
              void logout().catch((reason: unknown) => {
                setLogoutError(reason instanceof Error ? reason.message : 'Unable to sign out. Please try again.');
              });
            }}
          >
            Log out
          </button>
          {logoutError && <p role="alert">{logoutError}</p>}
        </section>
      </main>
    );
  }

  if (access.id === 'department-head') {
    return (
      <CatalogueCartProvider key={String(sessionUser.id)} owner={String(sessionUser.id)}>
        <DepartmentHeadWorkspace sessionUser={sessionUser} />
        <ToastViewport />
      </CatalogueCartProvider>
    );
  }

  return <CatalogueCartProvider key={String(sessionUser.id)} owner={String(sessionUser.id)}><AdminApp authenticatedAccess={access} sessionUser={sessionUser} /></CatalogueCartProvider>;
}

type Language = 'en' | 'lg' | 'sw';
const THEME_STORAGE_KEY = 'greenhill.pms.theme';

function readInitialTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

export function AdminApp({
  authenticatedAccess,
  sessionUser,
}: {
  authenticatedAccess: NonNullable<ReturnType<typeof accessProfileForRoles>>;
  sessionUser?: CurrentSessionUser | null;
}) {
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
    initials: item.full_name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase(),
    time: '',
    color: 'purple',
  }));
  const [staffRevision, setStaffRevision] = useState(0);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(() => {
    if (!access.pages.includes('Requests')) return null;
    const value = new URLSearchParams(window.location.search).get('requestId');
    return value && /^\d+$/.test(value) ? Number(value) : null;
  });
  const [selectedDeliveryRequisitionId, setSelectedDeliveryRequisitionId] = useState<number | null>(
    () => {
      if (!access.pages.includes('Requests')) return null;
      const value = new URLSearchParams(window.location.search).get('deliveryRequisitionId');
      return value && /^\d+$/.test(value) ? Number(value) : null;
    },
  );
  const [page, setPage] = useState(() => {
    const requisitionPath = /^\/requisitions\/(?:new|\d+\/edit)$/.test(window.location.pathname);
    if (requisitionPath && can(access, 'createRequisition')) return 'Create Requisition';
    const hasRequest =
      new URLSearchParams(window.location.search).has('requestId') ||
      new URLSearchParams(window.location.search).has('deliveryRequisitionId');
    if (hasRequest && access.pages.includes('Requests')) return 'Requests';
    if (window.location.pathname === '/drafts' && access.pages.includes('My Drafts'))
      return 'My Drafts';
    // Phase 3b: every page has its own address (src/app/routes/pagePaths.ts).
    if (window.location.pathname !== '/') {
      const pathPage = pageForPath(window.location.pathname, access.pages, access.landingPage);
      if (pathPage) return pathPage;
    }
    const historyPage = window.history.state?.appPage;
    if (typeof historyPage === 'string' && access.pages.includes(historyPage)) return historyPage;
    return access.landingPage;
  });
  const [financeReportsRefresh, setFinanceReportsRefresh] = useState(0);
  const mainRef = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(readInitialTheme);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [nonCatalogueRequestOpen, setNonCatalogueRequestOpen] = useState(false);
  const [reportIssueOpen, setReportIssueOpen] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [approvalRequestId, setApprovalRequestId] = useState<number | null>(null);
  const [configurationChangeId, setConfigurationChangeId] = useState<string | null>(null);
  const [sourcingDraftId, setSourcingDraftId] = useState<number | null>(null);
  const [sourcingDraftRoute, setSourcingDraftRoute] = useState<SourcingDraftRoute | null>(null);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [procurementWorkflowStage, setProcurementWorkflowStage] = useState<string | null>(null);
  const [budgetTab, setBudgetTab] = useState(access.id === 'budget-holder' ? 'Allocated Budget' : 'Available Budget');
  const [budgetToolbarActions, setBudgetToolbarActions] = useState<BudgetToolbarActions | null>(null);
  const campusApi = useApiCollection<CampusApiRecord>(
    '/api/campuses/',
    access.id === 'system-admin',
  );
  const {
    data: loadedData,
    loading,
    error,
    days,
    setDays,
    setWorkspaceId,
    setRange,
    setActivityFilters,
    assignRole,
    reload,
  } = useDashboard(access.id === 'system-admin');
  const data = loadedData ?? emptyDashboard;
  const { toast, notify } = useToast();
  const toggleTheme = () => setDark((current) => !current);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
  }, [dark]);

  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('gh-language');
      return saved === 'lg' || saved === 'sw' ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('gh-language', language);
    } catch {
      // Language remains available for this session.
    }
  }, [language]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [page, selectedRequestId, selectedDeliveryRequisitionId]);

  useEffect(() => {
    const handleHistoryNavigation = () => {
      const params = new URLSearchParams(window.location.search);
      const value = params.get('requestId');
      const canViewRequests = access.pages.includes('Requests');
      setSelectedRequestId(canViewRequests && value && /^\d+$/.test(value) ? Number(value) : null);
      const deliveryValue = params.get('deliveryRequisitionId');
      setSelectedDeliveryRequisitionId(
        canViewRequests && deliveryValue && /^\d+$/.test(deliveryValue)
          ? Number(deliveryValue)
          : null,
      );
      if (/^\/requisitions\/(?:new|\d+\/edit)$/.test(window.location.pathname) && can(access, 'createRequisition'))
        setPage('Create Requisition');
      else if (window.location.pathname === '/drafts' && access.pages.includes('My Drafts'))
        setPage('My Drafts');
      else if ((value || deliveryValue) && canViewRequests) setPage('Requests');
      else if (value || deliveryValue) setPage(access.landingPage);
      else if (
        window.location.pathname !== '/' &&
        pageForPath(window.location.pathname, access.pages, access.landingPage)
      )
        setPage(pageForPath(window.location.pathname, access.pages, access.landingPage) as string);
      else if (typeof window.history.state?.appPage === 'string') {
        const destination = normalizeConfigurationPage(window.history.state.appPage as string);
        setPage(access.pages.includes(destination) ? destination : access.landingPage);
      } else setPage(access.landingPage);
      setSourcingDraftId(
        typeof window.history.state?.sourcingDraftId === 'number'
          ? window.history.state.sourcingDraftId
          : null,
      );
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, [access]);

  // An address this role can't open shows the landing page (as before Phase 3b); make the
  // address bar match what is shown. Runs once, on first load.
  useEffect(() => {
    const path = window.location.pathname;
    const handledElsewhere = path === '/' || path === '/drafts' || /^\/requisitions\/(?:new|\d+\/edit)$/.test(path);
    if (handledElsewhere || pageForPath(path, access.pages, access.landingPage)) return;
    const shown = page === access.landingPage ? '/' : (pathForPage(page) ?? '/');
    window.history.replaceState(window.history.state, '', `${shown}${window.location.search}${window.location.hash}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first load only
  }, []);

  const navigationItems = navigationForAccess(access.pages);
  const requestItems = requestNavigationForAccess(access.pages).map((item) => ({
    ...item,
    displayLabel: access.id === 'procurement-officer' && item.label === 'Requests' ? 'My Requests' : item.label,
  }));

  function selectPreviewRole(roleId: (typeof roleProfileOptions)[number]['id']) {
    const nextProfile = roleProfileOptions.find((profile) => profile.id === roleId);
    if (!nextProfile) return;
    rolePreview.selectRole(roleId);
    setPage(nextProfile.landingPage);
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.delete('deliveryRequisitionId');
    url.searchParams.delete('contractId');
    if (url.searchParams.has('previewRole')) url.searchParams.set('previewRole', roleId);
    // The new role may not have the current page: start it at its landing page.
    url.pathname = '/';
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }

  function navigate(name: string) {
    if (name === 'Create Requisition' && can(access, 'createRequisition')) {
      openNewRequisition();
      return;
    }
    const quotationShortcut = name === 'Requisitions:Quotations';
    const destination = normalizeConfigurationPage(quotationShortcut ? 'Requisitions' : name);
    if (destination === 'Log out') {
      void logout()
        .catch((error: unknown) => {
          notify(error instanceof Error ? error.message : 'Unable to sign out. Please try again.', 'error');
        });
      return;
    }
    if (
      !access.pages.includes(destination) &&
      !(destination === 'Other request' && can(access, 'createRequisition'))
    )
      return;
    if (access.id === 'contract-officer' && destination === page && new URLSearchParams(window.location.search).has('contractId')) {
      const contractUrl = new URL(window.location.href);
      contractUrl.searchParams.delete('contractId');
      window.history.pushState({ appPage: destination }, '', contractUrl.pathname + contractUrl.search);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    const nextSourcingDraftId = destination === 'Sourcing & RFQs' ? sourcingDraftId : null;
    const alreadyThere =
      destination === page &&
      pageForPath(window.location.pathname, access.pages, access.landingPage) === destination;
    if (!alreadyThere) {
      // Phase 3b: the page's own address, so refresh keeps the page and links can be shared.
      const nextPath = pathForPage(destination) ?? '/';
      window.history.pushState(
        { appPage: destination, sourcingDraftId: nextSourcingDraftId },
        '',
        access.id === 'contract-officer' && new URLSearchParams(window.location.search).has('contractPreview')
          ? `${nextPath}?contractPreview=${new URLSearchParams(window.location.search).get('contractPreview') === 'off' ? 'off' : 'on'}`
          : nextPath,
      );
    }
    if (destination !== 'Sourcing & RFQs') setSourcingDraftId(null);
    if (destination === 'My Drafts' && page !== 'Sourcing & RFQs') setSourcingDraftRoute(null);
    setProcurementWorkflowStage(quotationShortcut ? 'Quotations' : null);
    if (destination === 'Procurement configuration') setProcurementSection('Catalogue');
    if (destination === 'Dashboard') reload();
    if (selectedRequestId !== null) {
      const url = new URL(window.location.href);
      url.searchParams.delete('requestId');
      url.searchParams.delete('deliveryRequisitionId');
      window.history.replaceState(
        { ...window.history.state, appPage: destination },
        '',
        `${url.pathname}${url.search}${url.hash}`,
      );
      setSelectedRequestId(null);
    }
    if (selectedDeliveryRequisitionId !== null) {
      const url = new URL(window.location.href);
      url.searchParams.delete('deliveryRequisitionId');
      window.history.replaceState(
        { ...window.history.state, appPage: destination },
        '',
        `${url.pathname}${url.search}${url.hash}`,
      );
      setSelectedDeliveryRequisitionId(null);
    }
    setPage(destination);
    setSidebar(false);
  }

  function openConfigurationChange(id: string) {
    setConfigurationChangeId(id);
    navigate("Configuration approvals");
  }

  function navigateProcurementStage(stage: string) {
    const destinations: Record<string, string> = {
      Requisition: 'Requisitions',
      Method: 'Requisitions',
      Sourcing: 'Sourcing & RFQs',
      Quotations: 'Supplier Quotations',
      Evaluation: 'Supplier Evaluation',
      Committee: 'Bid Evaluation',
      Award: 'Bid Evaluation',
      PO: 'Purchase Orders',
      Delivery: 'Deliveries',
      GRN: 'Deliveries',
    };
    const destination = destinations[stage];
    if (destination) navigate(destination);
  }

  function openRequest(id: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    const url = new URL(window.location.href);
    url.searchParams.set('requestId', String(id));
    url.searchParams.delete('deliveryRequisitionId');
    window.history.pushState(
      { requestDetails: true, appPage: 'Requests' },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedDeliveryRequisitionId(null);
    setSelectedRequestId(id);
  }

  function openBudgetApprovalRequest(id: number) {
    if (access.id !== 'budget-holder') {
      openRequest(id);
      return;
    }
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
    setApprovalRequestId(id);
    navigate('Approval queue');
  }

  function openNewRequisition() {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    window.history.pushState({ requisitionPage: true, appPage: page }, '', '/requisitions/new');
    setPage('Create Requisition');
    setSidebar(false);
  }

  function openDraft(draftId: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    window.history.pushState(
      { requisitionPage: true, appPage: page },
      '',
      `/requisitions/${draftId}/edit`,
    );
    setPage('Create Requisition');
  }

  function openReturnedRequisition(requisitionId: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    window.history.pushState(
      { requisitionPage: true, appPage: page },
      '',
      `/requisitions/${requisitionId}/edit`,
    );
    setPage('Create Requisition');
  }

  function closeRequisitionPage() {
    if (/^\/requisitions\/(?:new|\d+\/edit)$/.test(window.location.pathname)) {
      if (window.history.state?.requisitionPage) window.history.back();
      else navigate('My Drafts');
    }
  }

  function openDelivery(requisitionId: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.set('deliveryRequisitionId', String(requisitionId));
    window.history.pushState(
      { deliveryDetails: true, appPage: 'Requests' },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(requisitionId);
    setPage('Requests');
    setSidebar(false);
  }

  function returnToRequests() {
    if (window.history.state?.requestDetails || window.history.state?.deliveryDetails) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.delete('deliveryRequisitionId');
    window.history.replaceState(
      { ...window.history.state, appPage: 'Requests' },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
  }

  if (access.id === 'department-head') {
    return (
      <AccessProvider value={{ profile: access, isDevelopmentPreview: false }}>
        <DepartmentHeadPreviewContext.Provider
          value={
            false ? (
              <RolePreviewControl
                value={access.id}
                onChange={selectPreviewRole}
                className="department-head-role-preview"
              />
            ) : null
          }
        >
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
          page,
          dark,
          sidebar,
          navigate,
          setSidebar,
          toggleTheme,
          items: navigationItems,
          requestItems,
          showDashboard: access.pages.includes('Dashboard'),
          primaryGroupLabel:
            access.id === 'finance'
              ? 'FINANCE'
              : access.id === 'budget-holder'
                ? 'MY WORKSPACE'
                  : access.id === 'general-user'
                    ? 'MY WORKSPACE'
                    : access.id === 'procurement-officer'
                      ? 'MY WORKSPACE'
                      : access.id === 'contract-officer' ? 'CONTRACT MANAGEMENT' : 'ADMINISTRATION',
            budgetHolderStyle: access.id === 'budget-holder',
          executiveStyle: access.id === 'cfo',
          financeStyle: access.id === 'finance',
          supplierStyle: access.id === 'supplier',
          storeManagerStyle: access.id === 'store-manager',
          procurementStyle: access.id === 'procurement-officer',
          activeModuleStyle: access.id === 'cfo',
          profileName:
            access.id === 'finance'
              ? 'Suzan'
              : access.id === 'cfo'
                ? 'Amina N.'
                : access.id === 'budget-holder'
                  ? 'Precious'
                  : data.profile.name,
          profileInitials: data.profile.initials,
          profileRole: access.label,
          showCreateRequisition: can(access, 'createRequisition'),
          onCreateRequisition: openNewRequisition,
          onOpenBudget: access.id === 'budget-holder' ? () => { setBudgetTab('Allocated Budget'); navigate('Budget availability'); } : undefined,
          onNeedHelp: () => setReportIssueOpen(true),
        }}
        header={{
          onCheckoutCart: openNewRequisition,
          data,
          navigate,
          onOpenRequest: openRequest,
          onOpenApprovalRequest: openBudgetApprovalRequest,
          onOpenDelivery: openDelivery,
          onOpenConfigurationChange: openConfigurationChange,
          openSidebar: () => setSidebar(true),
          previewAction: null,
          action: (
            <>
              {access.id !== 'procurement-officer' &&
                !(access.id === 'budget-holder' && page === 'Budget availability' && ['Available Budget', 'Exceptional Budget'].includes(budgetTab)) && (
                  <CreateRequestButton
                    label={access.id === 'supplier' ? '+New Quotation' : '+New Request'}
                    onClick={access.id === 'supplier' ? () => navigate('Opportunities / RFQs') : openNewRequisition}
                  />
                )}
            </>
          ),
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
              onClose={() => setNonCatalogueRequestOpen(false)}
              onSubmitted={() => {
                setNonCatalogueRequestOpen(false);
                notify('Non-catalogue requisition submitted to Finance');
                navigate('Requests');
              }}
            />
            {toast && (
              <div role={toast.type === 'error' ? 'alert' : 'status'} className={`toast toast-${toast.type}`}>
                {toast.type === 'error' ? <LuTriangleAlert size={19} aria-hidden="true" /> : <LuCircleCheck size={19} aria-hidden="true" />}
                {toast.message}
              </div>
            )}
          </>
        }
      >
        <main
          ref={mainRef}
          className={`w-full px-4 pt-7 pb-6 ${page === 'Create Requisition' ? 'create-requisition-workspace !flex !min-h-0 !flex-col !overflow-hidden' : ''} ${access.id === 'finance' ? 'role-spacing-finance' : access.id === 'budget-holder' ? 'role-spacing-budget-holder' : ''} ${access.id === 'procurement-officer' || access.id === 'supplier' ? 'compact-workspace-gutter' : ''} ${page === 'Dashboard' || page === 'My Drafts' || page === 'Return request' ? '' : 'uniform-page'}`}
        >
          {/* Phase 3c-1: a page that crashes shows a message here; the sidebar and header keep working. */}
          <ErrorBoundary
            resetKeys={[page, selectedRequestId, selectedDeliveryRequisitionId]}
            fallback={({ reset }) => (
              <PageErrorFallback reset={reset} onGoHome={() => navigate(access.landingPage)} />
            )}
          >
          {page === 'Approval queue' && access.id === 'budget-holder' && (
            <OrganisationApprovalRequests />
          )}
          {access.id === 'budget-holder' && page === 'Budget availability' && <BudgetSubmissions author />}
          {access.id !== 'contract-officer' && !selectedRequestId &&
            !(access.id === 'system-admin' && isConfigurationPage(page)) &&
            page !== 'External Approvals' &&
            !(access.id === 'finance' && page === 'Payments') &&
            !(access.id === 'finance' && page === 'Audit trail') &&
            !(access.id === 'budget-holder' && page === 'Audit Trail') &&
            !(access.id === 'budget-holder' && page === 'Reports') &&
            page !== 'Requests' &&
            !(access.id === 'finance' && page === 'Request review') &&
            page !== 'Bid Evaluation' &&
            page !== 'Dashboard' &&
            page !== 'Executive Dashboard' &&
            page !== 'School approvals' &&
            page !== 'Catalogue approvals' &&
            page !== 'Finance Dashboard' &&
            page !== 'Financial coding' &&
            page !== 'Approval queue' &&
            page !== 'Review Requests' &&
            !(access.id === 'finance' && page === 'Budget availability') &&
            !(access.id === 'budget-holder' && page === 'Budget availability') &&
            !(access.id === 'cfo' && (page === 'Configuration approvals' || page === 'Budget utilization' || page === 'Audit trail' || page === 'Purchase orders' || page === 'Verification reviews')) &&
            !(access.id === 'budget-holder' && ['Approve request', 'Approval queue', 'Review Requests', 'Incoming requests', 'Review request'].includes(page)) &&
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
            !(access.id === 'procurement-officer' && page === 'My Drafts') &&
            page !== 'Create Requisition' &&
            page !== 'Create Purchase Order' &&
            page !== 'Purchase Order Tracking' &&
            page !== 'Deliveries' &&
            page !== 'Contracts' &&
            page !== 'Sourcing & RFQs' &&
            page !== 'Supplier Evaluation' &&
            page !== 'Supplier Quotations' &&
            !(access.id === 'supplier' && page === 'Messages') &&
            !(access.id === 'supplier' && page === 'Opportunities / RFQs') &&
            !(access.id === 'supplier' && page === 'Company Profile') &&
            !(access.id === 'supplier' && page === 'Supporting Documents') &&
            !(access.id === 'supplier' && (page === 'Contracts / Awards' || page === 'Contracts & Awards')) &&
            page !== 'Purchase Orders' && (
              access.id !== 'procurement-officer' || page !== 'Reports'
            ) && (
              page !== 'Supplier Management' &&
              <div className={`${page === 'Reports' && (access.id === 'finance' || access.id === 'cfo') ? 'mb-2' : 'mb-5'} flex flex-wrap items-center justify-between gap-4`}>
                <div>
                  <h1 className={page === 'My Drafts' ? 'text-[12px]' : undefined}>{page === 'Supplier Management' || page === 'Procurement configuration' && procurementSection === 'Supplier management & registry' ? 'Supplier Management' : page}</h1>
                  <p className={page === 'My Drafts' ? 'text-[9px]' : undefined}>
                    {page === 'Supplier Management' || page === 'Procurement configuration' && procurementSection === 'Supplier management & registry'
                      ? 'Registered suppliers and compliance status.'
                      : page === 'Procurement configuration'
                      ? 'Maintain catalogue records, categories and registered suppliers.'
                      : page === 'Organisations'
                        ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                        : page === 'Reports' && (access.id === 'finance' || access.id === 'cfo')
                          ? 'Generate and export financial procurement reports.'
                        : 'Manage your school administration workspace.'}
                  </p>
                </div>
                {page === 'Reports' && (access.id === 'finance' || access.id === 'cfo') ? <div className="flex flex-col items-end gap-1 text-xs text-muted">
                  <span>{new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kampala' }).format(new Date())} EAT</span>
                  <button type="button" className="report-link inline-flex items-center gap-1" onClick={() => setFinanceReportsRefresh((value) => value + 1)}><LuRefreshCw size={13} /> Refresh</button>
                </div> : access.id !== 'supplier' &&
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
                      {page === 'Procurement configuration' || page === 'Supplier Management' ? (
                        <LuPlus size={18} aria-hidden="true" />
                      ) : (
                        <LuUserRoundPlus size={18} aria-hidden="true" />
                      )}
                      {page === 'Procurement configuration' || page === 'Supplier Management'
                          ? procurementSection === 'Categories'
                            ? 'Add category'
                            : page === 'Supplier Management' || procurementSection === 'Supplier management & registry'
                              ? 'Register Supplier'
                              : 'Add item'
                          : 'Assign a role'}
                    </button>
                  )}
              </div>
            )}
          {(access.id === 'finance' || access.id === 'budget-holder') &&
            (page === 'Budget availability' || (access.id === 'finance' && page === 'Financial coding')) && (
              <div className="mb-5 flex flex-wrap items-end gap-2 border-b border-line">
                <nav className="flex flex-wrap" aria-label="Budget sections" role="tablist">
                  {['Allocated Budget', ...(access.id === 'finance' ? [] : ['Committed Budget']), 'Available Budget', ...(access.id === 'budget-holder' ? ['Exceptional Budget'] : ['Cost Centre'])].map((tab) => {
                    const active = tab === 'Cost Centre'
                      ? access.id === 'finance' && page === 'Financial coding'
                      : page === 'Budget availability' && budgetTab === tab;
                    return <button key={tab} type="button" role="tab" aria-selected={active}
                      className={`border-b-2 px-4 py-3 text-sm font-semibold ${active ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`}
                      onClick={() => {
                        if (tab === 'Cost Centre' && access.id === 'finance') navigate('Financial coding');
                        else {
                          setBudgetTab(tab);
                          if (page === 'Financial coding') navigate('Budget availability');
                        }
                      }}>{tab}</button>;
                  })}
                </nav>
                {access.id === 'budget-holder' && page === 'Budget availability' && budgetToolbarActions && (
                  <div className="ml-auto flex items-center gap-2 pb-2">
                    {budgetToolbarActions.refresh && <button type="button" disabled={budgetToolbarActions.refreshing} onClick={budgetToolbarActions.refresh} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-content disabled:opacity-50"><LuRefreshCw size={14} aria-hidden="true"/>Refresh</button>}
                    {budgetToolbarActions.exportCsv && <button type="button" disabled={budgetToolbarActions.exportDisabled} onClick={budgetToolbarActions.exportCsv} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-content disabled:opacity-50"><LuDownload size={14} aria-hidden="true"/>Export</button>}
                  </div>
                )}
              </div>
            )}
          {page === 'Create Requisition' ? (
            <CreateRequisitionPage
              key={window.location.pathname}
              dark={dark}
              draftId={Number(window.location.pathname.match(/^\/requisitions\/(\d+)\/edit$/)?.[1]) || undefined}
              onCancel={closeRequisitionPage}
              onSubmitted={() => {
                window.dispatchEvent(
                  new CustomEvent('greenhill:records-changed', {
                    detail: { path: '/api/requisitions/' },
                  }),
                );
                navigate('Requests');
                notify('Requisition submitted successfully');
              }}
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
          ) : selectedRequestId !== null ? (
            <RequestDetailsPage
              requestId={String(selectedRequestId)}
              onBack={returnToRequests}
              onEditReturned={openReturnedRequisition}
              onNewRequest={can(access, 'createRequisition') ? () => { setSelectedRequestId(null); openNewRequisition(); } : undefined}
              canReview={can(access, 'reviewRequests')}
              canReturn={false}
              sharedRequestAccess={access.id === 'finance'}
              withoutAuth={false}
              showTrackingApprovalHistory={access.id === 'finance'}
            />
          ) : page === 'Requests' ? (
            <RequestsPage onViewRequest={openRequest} requestTitle={access.id === 'budget-holder' ? 'My Requests' : 'Requests'} financeView={access.id === 'finance'} />
          ) : access.id === 'contract-officer' && page.startsWith('Contract') ? (
            <ContractOfficerWorkspace key={page} page={page} navigate={navigate} />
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
          ) : access.id === 'supplier' && page === 'Opportunities / RFQs' ? (
            <SupplierOpportunitiesPage navigate={navigate} />
          ) : access.id === 'supplier' && page === 'Company Profile' ? (
            <SupplierCompanyProfilePage />
          ) : access.id === 'supplier' && page === 'Supporting Documents' ? (
            <SupplierDocumentsPage />
          ) : access.id === 'supplier' && (page === 'Contracts / Awards' || page === 'Contracts & Awards') ? (
            <SupplierContractsAwardsPage />
          ) : access.id === 'supplier' && page === 'Purchase Orders' ? (
            <SupplierPurchaseOrdersPage />
          ) : access.id === 'supplier' && page === 'Deliveries' ? (
            <SupplierDeliveriesPage />
          ) : access.id === 'supplier' && page === 'My Quotations' ? (
            <SupplierMyQuotationsPage />
          ) : access.id === 'system-admin' && page === 'Archive & retention' ? (
            <ArchiveManagementPage />
          ) : access.id === 'procurement-officer' && page === 'Supplier Quotations' ? (
            <SupplierQuotationsPage onBack={() => navigate('Requisitions')} onNavigateStage={(stage) => navigateProcurementStage(stage)} />
          ) : access.id === 'procurement-officer' && page === 'Supplier Evaluation' ? (
            <SupplierEvaluationPage onBack={() => navigate('Supplier Quotations')} onNavigateStage={(stage) => navigateProcurementStage(stage)} />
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
            <BidEvaluationPage />
          ) : access.id === 'procurement-officer' && page === 'External Approvals' ? (
            <ExternalApprovalsPage />
          ) : access.id === 'procurement-officer' && page === 'Create Purchase Order' ? (
            <PurchaseOrdersPage navigate={navigate} createMode />
          ) : access.id === 'procurement-officer' && page === 'Purchase Order Tracking' ? (
            <PurchaseOrderTrackingPage navigate={navigate} />
          ) : access.id === 'procurement-officer' && page === 'Deliveries' ? (
            <ProcurementDeliveriesPage />
          ) : access.id === 'procurement-officer' && page === 'Contracts' ? (
            <ProcurementContractsPage />
          ) : access.id === 'procurement-officer' && page === 'Purchase Orders' ? (
            <PurchaseOrdersPage navigate={navigate} />
          ) : access.id === 'finance' && page === 'Catalogue approvals' ? (
            <FinanceCatalogueApprovalsPage />
          ) : access.id === 'cfo' && page === 'School approvals' ? (
            <CfoSchoolApprovalsPage onOpenSchools={() => navigate('School approvals')} onOpenConfigurations={() => navigate('Configuration approvals')} />
          ) : access.id === 'cfo' && page === 'Verification reviews' ? (
            <CfoVerificationReviewsPage />
          ) : access.id === 'cfo' && page === 'Configuration approvals' ? (
            <CfoConfigurationApprovalsPage focusChangeId={configurationChangeId} onOpenSchools={() => navigate('School approvals')} onOpenConfigurations={() => navigate('Configuration approvals')} />
          ) : access.id === 'cfo' && page === 'Purchase orders' ? (
            <CfoPurchaseOrdersPage />
          ) : access.id === 'cfo' && page === 'Budget utilization' ? (
            <CfoBudgetOversightPage />
          ) : page === 'Executive Dashboard' ? (
            <ExecutiveDashboardPage
              onOpenApprovals={() => navigate('Approval queue')}
              onOpenAuditTrail={() => navigate('Audit trail')}
              onOpenBudget={() => navigate('Budget utilization')}
              onOpenPurchaseOrders={() => navigate('Purchase orders')}
            />
          ) : access.id === 'finance' &&
            page === 'Finance Dashboard' ? (
            <FinanceDashboardPage onOpenApprovals={() => navigate('Approval queue')} onOpenPayments={() => navigate('Payments')} />
          ) : access.id === 'finance' && page === 'Budget availability' ? (
            budgetTab === 'Allocated Budget' ? <FinanceAllocatedBudgetPage /> : <FinanceBudgetAvailabilityPage onDraftSaved={() => navigate('My Drafts')} />
          ) : access.id === 'finance' && page === 'Payments' ? (
            <PaymentConfirmationPage />
          ) : access.id === 'finance' && page === 'Financial coding' ? (
            <FinanceFinancialCodingPage />
          ) : access.id === 'finance' && page === 'Audit trail' ? (
            <FinanceAuditTrailPage />
          ) : access.id === 'cfo' && page === 'Audit trail' ? (
            <FinanceAuditTrailPage audience="CFO" />
          ) : access.id === 'finance' && page === 'Request review' ? (
            <FinanceRequestReviewPage />
          ) : access.id === 'finance' && page === 'Approval queue' ? (
            <FinanceApprovalsPage />
          ) : access.id === 'budget-holder' && page === 'Audit Trail' ? (
            <FinanceAuditTrailPage audience="Budget Holder" />
          ) : access.id === 'cfo' && page === 'Approval queue' ? (
            <CfoApprovalQueuePage />
          ) : access.id === 'budget-holder' && page === 'Review Requests' ? (
            <BudgetApprovalPage title="Review Requests" focusRequestId={approvalRequestId} onViewBudget={() => navigate('Budget availability')} />
          ) : access.id === 'budget-holder' && page === 'Approval queue' ? (
            <BudgetApprovalPage focusRequestId={approvalRequestId} onViewBudget={() => navigate('Budget availability')} />
          ) : access.id === 'budget-holder' && page === 'Incoming requests' ? (
            <BudgetApprovalPage onViewBudget={() => navigate('Budget availability')} />
          ) : access.id === 'budget-holder' && page === 'Review request' ? (
            <BudgetApprovalPage focusRequestId={approvalRequestId} openFirstPending onViewBudget={() => navigate('Budget availability')} />
          ) : access.id === 'budget-holder' && page === 'Approve request' ? (
            <BudgetApprovalPage focusRequestId={approvalRequestId} initialAction="approve" onViewBudget={() => navigate('Budget availability')} onBackToQueue={() => navigate('Approval queue')} />
          ) : access.id === 'budget-holder' && page === 'Return request' ? (
            <BudgetApprovalPage focusRequestId={approvalRequestId} initialAction="return" onViewBudget={() => navigate('Budget availability')} onBackToQueue={() => navigate('Approval queue')} />
          ) : access.id === 'budget-holder' && page === 'Budget availability' ? (
            budgetTab === 'Allocated Budget' ? <BudgetHolderAllocatedBudgetPage onToolbarActionsChange={setBudgetToolbarActions} /> : budgetTab === 'Committed Budget' ? <BudgetHolderCommittedBudgetPage onToolbarActionsChange={setBudgetToolbarActions} /> : budgetTab === 'Exceptional Budget'
              ? <BudgetHolderExceptionalBudgetPage onToolbarActionsChange={setBudgetToolbarActions} />
              : <BudgetHolderBudgetAvailabilityPage onOpenExceptionalBudget={() => setBudgetTab('Exceptional Budget')} onToolbarActionsChange={setBudgetToolbarActions} />
          ) : access.id === 'budget-holder' && page === 'Purchase orders' ? (
            <BudgetHolderPurchaseOrdersPage />
          ) : access.pages.includes('Requisitions') && page === 'Requisitions' ? (
            <ProcurementRequisitionsPage onNavigate={navigate} initialWorkflowStage={procurementWorkflowStage ?? undefined} />
          ) : access.id === 'procurement-officer' && page === 'Reports' ? (
            <ProcurementReportsPage onOpenRequest={openRequest} />
          ) : access.id === 'store-manager' && [
            'Inventory & Stock',
            'Delivery & Inspection',
            'Goods Receipts',
            'Supplier Performance',
            'Returns & Damages',
            'Reports & Analytics',
          ].includes(page) ? (
            <StoreManagerModulePage page={page} />
          ) : page === 'Reports' && access.id === 'cfo' ? null : page === 'Reports' ? (
            <ReportsPage key={access.id === 'finance' ? financeReportsRefresh : 'reports'} audience={access.id === 'finance' ? 'finance' : access.id === 'budget-holder' ? 'department_head' : undefined} budgetHolder={access.id === 'budget-holder'} />
          ) : page === 'Item Categorization' ? (
            <CatalogueSelectionPage canDelete={access.id === 'system-admin'} onOtherRequest={() => setNonCatalogueRequestOpen(true)} onEditDraft={openDraft} />
          ) : page === 'Dashboard' ? (
            access.id === 'budget-holder' ? (
              <BudgetHolderDashboardPage
                onOpenApprovals={() => navigate('Approval queue')}
                onOpenBudgets={(tab) => { setBudgetTab(tab); navigate('Budget availability'); }}
                onOpenRequests={() => navigate('Review Requests')}
                onOpenRequest={openBudgetApprovalRequest}
                onCreateRequest={() => navigate('Create Requisition')}
                onOpenReports={() => navigate('Reports')}
              />
            ) : access.id === 'procurement-officer' ? (
              <ProcurementOfficerDashboard navigate={navigate} />
            ) : access.id === 'store-manager' ? (
              <StoreManagerDashboard navigate={navigate} />
            ) : usesNonApproverLayout(access) ? (
              <NonApproverDashboardPage
                notice={access.id === 'system-admin' && (loading || error) ? <DashboardFeedback retryLabel="Retry connection" loading={loading} message={loading ? 'Loading live workspace data...' : 'Live data unavailable: ' + error + ' The workspace is showing its empty state until the connection is restored.'} onRetry={error ? reload : undefined} /> : undefined}
                data={data}
                days={days}
                onPeriodChange={setDays}
                onRangeChange={setRange}
                onActivityFiltersChange={setActivityFilters}
                navigate={navigate}
                onWorkspaceChange={setWorkspaceId}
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
                This role is listed for planning, but its workspace has not been built yet. When its
                screens are ready, add their pages and capabilities to the shared role profile.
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
                onCreate={() => {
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
              <DraftsPage
                onEditDraft={openDraft}
                alignFiltersForRole={access.id === 'system-admin' || access.id === 'general-user'}
              />
            )
          ) : page === 'Personal settings' ? (
            <PersonalSettingsPage
              dark={dark}
              onToggleTheme={toggleTheme}
              language={language}
              onLanguageChange={setLanguage}
              currentUser={{ fullName: data.profile.name }}
              onManageAccess={() =>
                window.location.assign(
                  import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
                    'https://greenhill-auth-frontend2.onrender.com',
                )
              }
            />
          ) : page === 'Users & Permissions' ? (
            <UsersPermissionsPage key={staffRevision} onAssignRole={() => setModal(true)} />
          ) : (
            <ModulePage
              key={page}
              page={page}
              accessPages={access.pages}
              financeView={access.id === 'finance'}
              eventRole={access.id === 'finance' || access.id === 'procurement-officer' || access.id === 'budget-holder' ? access.id : undefined}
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
          </ErrorBoundary>
          <footer>
            Greenhill Schools <span>Procurement Management System</span>
          </footer>
        </main>
        {reportIssueOpen && (
          <ReportIssueModal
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
