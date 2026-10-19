import { emptyDashboard } from './data/emptyDashboard';
import { request } from './api/client';
import { costCenterSavePayload, mapCostCenter, type CostCenterApiRecord } from './api/costCenters';
import { campusSavePayload, mapCampusDetails, type CampusApiRecord } from './api/campuses';
import { useApiCollection } from './hooks/useApiCollection';
import { useEffect, useRef, useState } from 'react';
import { LuCircleCheck, LuPlus, LuUserRoundPlus } from 'react-icons/lu';
import { AppShell } from './components/layout/AppShell';
import { navigationForAccess, requestNavigation } from './config/navigation';
import { AssignRoleDialog } from './components/users/AssignRoleDialog';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
import { DepartmentHeadWorkspace } from './pages/DepartmentHeadWorkspace';
import { ModulePage } from './pages/ModulePage';
import UsersPermissionsPage from './pages/Users&Permissions';
import { CreateRequisitionModal } from './components/Requisitions/CreateRequisitionModal';
import { PersonalSettingsPage } from './pages/PersonalSettings';
import { useDashboard } from './hooks/useDashboard';
import { useToast } from './hooks/useToast';
import type { Department, User } from './types';
import { organisationsApi } from './api/organisations';
import { SupplierOnboarding } from './pages/SupplierOnboardingPage';
import { CatalogueSelectionPage } from './pages/CatalogueSelectionPage';
import { NonCatalogueRequestForm } from './components/purchase/NonCatalogueRequestForm';
import { RequestsPage } from './pages/RequestsPage';
import RequestDetailsPage from './pages/Requestdetailspage';
import { DeliveryDetailsPage } from './pages/DeliveryDetailsPage';
import DraftsPage from './pages/DraftsPage';
type Language = 'en' | 'lg' | 'sw';

export default function App() {
  const supplierOnboarding = new URLSearchParams(window.location.search).has('supplierOnboarding');

  if (supplierOnboarding) return <SupplierOnboarding />;

  if (window.location.pathname.startsWith('/department-head')) {
    return <DepartmentHeadWorkspace />;
  }

  return <AdminApp />;
}

function AdminApp() {
  const staffApi = useApiCollection<{
    id: number;
    name: string;
    email: string;
    roles: string[];
    status: string;
    initials: string;
  }>('/api/frontend/staff/');
  const assignUsers: User[] = staffApi.records.map((item) => ({
    id: String(item.id),
    name: item.name,
    email: item.email,
    role: item.roles.join(' + '),
    status:
      item.status === 'Active' ? 'Active' : item.status === 'Pending' ? 'Pending' : 'Inactive',
    initials: item.initials,
    time: '',
    color: 'purple',
  }));
  const [staffRevision, setStaffRevision] = useState(0);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(() => {
    const value = new URLSearchParams(window.location.search).get('requestId');
    return value && /^\d+$/.test(value) ? Number(value) : null;
  });
  const [selectedDeliveryRequisitionId, setSelectedDeliveryRequisitionId] = useState<number | null>(
    () => {
      const value = new URLSearchParams(window.location.search).get('deliveryRequisitionId');
      return value && /^\d+$/.test(value) ? Number(value) : null;
    },
  );
  const [page, setPage] = useState(() =>
    new URLSearchParams(window.location.search).has('requestId') ||
    new URLSearchParams(window.location.search).has('deliveryRequisitionId')
      ? 'Requests'
      : window.location.pathname === '/drafts'
        ? 'My Drafts'
        : 'Dashboard',
  );
  const mainRef = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(false);
  const [requisitionModalOpen, setRequisitionModalOpen] = useState(false);
  const [draftToEditId, setDraftToEditId] = useState<number>();
  const [nonCatalogueRequestOpen, setNonCatalogueRequestOpen] = useState(false);
  const [procurementCreateRequest, setProcurementCreateRequest] = useState(0);
  const [workflowCreateRequest, setWorkflowCreateRequest] = useState(0);
  const [procurementSection, setProcurementSection] = useState('Catalogue');
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [apiDepartmentUsers, setApiDepartmentUsers] = useState<User[]>([]);
  const [departmentApiLoading, setDepartmentApiLoading] = useState(true);
  const [departmentApiError, setDepartmentApiError] = useState('');
  const costCenterApi = useApiCollection<CostCenterApiRecord>('/api/cost-centers/');
  const campusApi = useApiCollection<CampusApiRecord>('/api/campuses/');
  const costCenters = costCenterApi.records.map(mapCostCenter);
  const campusDetails = mapCampusDetails(campusApi.records);
  const {
    data: loadedData,
    loading,
    error,
    days,
    setDays,
    setWorkspaceId,
    setRange,
    assignRole,
    reload,
  } = useDashboard();
  const data = loadedData ?? emptyDashboard;
  const { toast, notify } = useToast();
  const toggleTheme = () => setDark((current) => !current);

  useEffect(() => {
    const restoreRoute = () =>
      setPage(window.location.pathname === '/drafts' ? 'My Drafts' : 'Dashboard');
    window.addEventListener('popstate', restoreRoute);
    return () => window.removeEventListener('popstate', restoreRoute);
  }, []);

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
      setSelectedRequestId(value && /^\d+$/.test(value) ? Number(value) : null);
      const deliveryValue = params.get('deliveryRequisitionId');
      setSelectedDeliveryRequisitionId(
        deliveryValue && /^\d+$/.test(deliveryValue) ? Number(deliveryValue) : null,
      );
      if (value || deliveryValue) setPage('Requests');
      else if (typeof window.history.state?.appPage === 'string')
        setPage(window.history.state.appPage);
    };
    window.addEventListener('popstate', handleHistoryNavigation);
    return () => window.removeEventListener('popstate', handleHistoryNavigation);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let candidatesController: AbortController | null = null;
    const refreshCandidates = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path !== '/api/frontend/staff/') return;
      candidatesController?.abort();
      const pending = new AbortController();
      candidatesController = pending;
      organisationsApi
        .loadDepartmentHeadCandidates(pending.signal)
        .then((records) => {
          if (!pending.signal.aborted) setApiDepartmentUsers(records);
        })
        .catch((reason: unknown) => {
          if (!pending.signal.aborted)
            setDepartmentApiError(
              reason instanceof Error ? reason.message : 'Unable to refresh department owners.',
            );
        });
    };
    window.addEventListener('greenhill:records-changed', refreshCandidates);
    Promise.all([
      organisationsApi.loadDepartments(controller.signal),
      organisationsApi.loadDepartmentHeadCandidates(controller.signal),
    ])
      .then(([departmentRecords, candidates]) => {
        if (controller.signal.aborted) return;
        setApiDepartments(departmentRecords);
        setApiDepartmentUsers(candidates);
        setDepartmentApiError('');
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setDepartmentApiError(
            reason instanceof Error ? reason.message : 'Unable to load departments from the API.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setDepartmentApiLoading(false);
      });
    return () => {
      controller.abort();
      candidatesController?.abort();
      window.removeEventListener('greenhill:records-changed', refreshCandidates);
    };
  }, []);

  const navigationItems = navigationForAccess(loadedData?.profile.allowedPages);
  const canManageUsers = loadedData?.profile.allowedPages?.includes('Users & Permissions') ?? false;

  function navigate(name: string) {
    if (name === 'Log out') {
      void request('/auth/logout/', { method: 'POST' })
        .then(() => {
          window.location.assign(
            import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
              'https://greenhill-auth-frontend2.onrender.com',
          );
        })
        .catch((error: unknown) => {
          notify(error instanceof Error ? error.message : 'Unable to sign out. Please try again.');
        });
      return;
    }
    const commonPages = ['Dashboard', 'My Drafts', 'Personal settings', 'Notifications', 'Log out'];
    if (
      !commonPages.includes(name) &&
      name !== 'Other request' &&
      !(name === 'Users & Permissions' && canManageUsers) &&
      !navigationItems.some((item) => item.label === name) &&
      !requestNavigation.some((item) => item.label === name)
    )
      return;
    if (name === 'Procurement configuration') setProcurementSection('Catalogue');
    if (name === 'Dashboard') reload();
    if (name === 'My Drafts') window.history.pushState(null, '', '/drafts');
    else if (window.location.pathname === '/drafts') window.history.pushState(null, '', '/');
    if (selectedRequestId !== null) {
      const url = new URL(window.location.href);
      url.searchParams.delete('requestId');
      url.searchParams.delete('deliveryRequisitionId');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      setSelectedRequestId(null);
    }
    if (selectedDeliveryRequisitionId !== null) {
      const url = new URL(window.location.href);
      url.searchParams.delete('deliveryRequisitionId');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      setSelectedDeliveryRequisitionId(null);
    }
    setPage(name);
    setSidebar(false);
  }

  function openNewRequisition() {
    setDraftToEditId(undefined);
    setRequisitionModalOpen(true);
  }

  function openDraft(draftId: number) {
    setDraftToEditId(draftId);
    setRequisitionModalOpen(true);
  }

  function openReturnedRequisition(requisitionId: number) {
    setDraftToEditId(requisitionId);
    setRequisitionModalOpen(true);
  }

  function openRequest(id: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    const url = new URL(window.location.href);
    url.searchParams.set('requestId', String(id));
    url.searchParams.delete('deliveryRequisitionId');
    window.history.pushState(
      { requestDetails: true },
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setSelectedDeliveryRequisitionId(null);
    setSelectedRequestId(id);
  }

  function openDelivery(requisitionId: number) {
    window.history.replaceState({ appPage: page }, '', window.location.href);
    const url = new URL(window.location.href);
    url.searchParams.delete('requestId');
    url.searchParams.set('deliveryRequisitionId', String(requisitionId));
    window.history.pushState(
      { deliveryDetails: true },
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
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setSelectedRequestId(null);
    setSelectedDeliveryRequisitionId(null);
  }

  async function saveDepartment(department: Department) {
    const exists = apiDepartments.some((item) => item.id === department.id);
    const saved = await organisationsApi.saveDepartment(department, exists);
    setApiDepartments((current) =>
      exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [...current, saved].sort((left, right) => left.name.localeCompare(right.name)),
    );
    notify('Department saved successfully');
  }

  return (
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
        showCreateRequisition: true,
        onCreateRequisition: openNewRequisition,
      }}
      header={{
        data,
        navigate,
        onOpenDelivery: openDelivery,
        openSidebar: () => setSidebar(true),
        action: (
          <>
            {canManageUsers && (
              <button
                className="primary-button shell-header-action"
                disabled={!loadedData || !assignUsers.length || !data.roles.length}
                onClick={() => setModal(true)}
              >
                <LuUserRoundPlus size={12} />
                Assign a role
              </button>
            )}
            <button
              type="button"
              className="primary-button whitespace-nowrap !px-4 !py-2 !text-[9px]"
              onClick={openNewRequisition}
            >
              Create request
            </button>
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
          {requisitionModalOpen && (
            <CreateRequisitionModal
              key={draftToEditId ?? 'new-requisition'}
              draftId={draftToEditId}
              onClose={() => {
                setRequisitionModalOpen(false);
                setDraftToEditId(undefined);
              }}
              onSubmitted={() => {
                window.dispatchEvent(
                  new CustomEvent('greenhill:records-changed', {
                    detail: { path: '/api/requisitions/' },
                  }),
                );
                setRequisitionModalOpen(false);
                setDraftToEditId(undefined);
                setPage('Requests');
                notify('Requisition submitted successfully');
              }}
              onDraftSaved={(draftId, status) => {
                window.dispatchEvent(
                  new CustomEvent('greenhill:records-changed', {
                    detail: { path: '/api/requisitions/' },
                  }),
                );
                if (status === 'RETURNED') {
                  notify(`Returned requisition REQ-${draftId} changes saved`);
                  setRequisitionModalOpen(false);
                  setDraftToEditId(undefined);
                  return;
                }
                notify(`Draft ${draftId} saved successfully`);
                setRequisitionModalOpen(false);
                setDraftToEditId(undefined);
                navigate('My Drafts');
              }}
            />
          )}
          <NonCatalogueRequestForm
            open={nonCatalogueRequestOpen}
            dark={dark}
            onClose={() => setNonCatalogueRequestOpen(false)}
          />
          {toast && (
            <div role="status" className="toast">
              <LuCircleCheck size={19} aria-hidden="true" />
              {toast}
            </div>
          )}
        </>
      }
    >
      <main
        ref={mainRef}
        className={`w-full px-4 pt-7 pb-6 ${page === 'Dashboard' || page === 'My Drafts' ? '' : 'uniform-page'}`}
      >
        {!selectedRequestId &&
          page !== 'Requests' &&
          page !== 'Dashboard' &&
          page !== 'Support & activity' &&
          page !== 'Users & Permissions' &&
          page !== 'System settings' &&
          page !== 'Personal settings' &&
          page !== 'Item Categorization' &&
          page !== 'Notifications' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1>{page}</h1>
                <p>
                  {page === 'Procurement configuration'
                    ? 'Maintain catalogue records, categories and registered suppliers.'
                    : page === 'Workflow configuration'
                      ? 'Define who approves each purchase, in which order and within what scope.'
                      : page === 'Organisations'
                        ? 'Manage campuses, departments, cost centre codes and accountable owners.'
                        : 'Manage your school administration workspace.'}
                </p>
              </div>
              {page !== 'Organisations' && page !== 'Support & activity' && page !== 'Reports' && (
                <button
                  className="primary-button inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={
                    page !== 'Procurement configuration' &&
                    page !== 'Workflow configuration' &&
                    (!loadedData || !apiDepartmentUsers.length || !data.roles.length)
                  }
                  onClick={() =>
                    page === 'Procurement configuration'
                      ? setProcurementCreateRequest((request) => request + 1)
                      : page === 'Workflow configuration'
                        ? setWorkflowCreateRequest((request) => request + 1)
                        : setModal(true)
                  }
                >
                  {page === 'Procurement configuration' || page === 'Workflow configuration' ? (
                    <LuPlus size={18} aria-hidden="true" />
                  ) : (
                    <LuUserRoundPlus size={18} aria-hidden="true" />
                  )}
                  {page === 'Workflow configuration'
                    ? 'Add approval rule'
                    : page === 'Procurement configuration'
                      ? procurementSection === 'Categories'
                        ? 'Add category'
                        : procurementSection === 'Supplier management & registry'
                          ? 'Invite supplier'
                          : 'Add item'
                      : 'Assign a role'}
                </button>
              )}
            </div>
          )}
        {page !== 'Requests' && (loading || error) && (
          <section
            className="card mb-4"
            role={error ? 'alert' : 'status'}
            aria-live={error ? 'assertive' : 'polite'}
          >
            <p>
              {loading
                ? 'Loading live workspace data...'
                : `Live data unavailable: ${error} The workspace is showing its empty state until the connection is restored.`}
            </p>
            {error && (
              <button type="button" className="primary-button" onClick={reload}>
                Retry connection
              </button>
            )}
          </section>
        )}
        {selectedDeliveryRequisitionId !== null ? (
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
          />
        ) : page === 'Requests' ? (
          <RequestsPage onViewRequest={openRequest} />
        ) : page === 'Reports' ? (
          <ReportsPage />
        ) : page === 'Item Categorization' ? (
          <CatalogueSelectionPage onOtherRequest={() => setNonCatalogueRequestOpen(true)} />
        ) : page === 'Dashboard' ? (
          <DashboardPage
            data={data}
            days={days}
            onPeriodChange={setDays}
            onRangeChange={setRange}
            navigate={navigate}
            onWorkspaceChange={setWorkspaceId}
          />
        ) : page === 'My Drafts' ? (
          <DraftsPage onEditDraft={openDraft} />
        ) : page === 'Personal settings' ? (
          <PersonalSettingsPage
            dark={dark}
            onToggleTheme={toggleTheme}
            language={language}
            onLanguageChange={setLanguage}
            currentUser={data.users[0] ?? { fullName: data.profile.name }}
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
            data={data}
            dark={dark}
            navigate={navigate}
            onOpenDelivery={openDelivery}
            toggleTheme={toggleTheme}
            departments={apiDepartments}
            departmentUsers={apiDepartmentUsers}
            departmentApiLoading={
              departmentApiLoading || campusApi.loading || costCenterApi.loading
            }
            departmentApiError={departmentApiError || campusApi.error || costCenterApi.error}
            campuses={campusApi.records.map((item) => item.name)}
            costCenters={costCenters}
            saveCostCenter={async (costCenter) => {
              const existing = costCenterApi.records.find(
                (item) => String(item.id) === costCenter.id,
              );
              const saved = await costCenterApi.save(
                existing ? { id: existing.id } : {},
                costCenterSavePayload(costCenter),
              );
              if (!saved)
                throw new Error(
                  'Cost centre could not be saved. Check its code, department and owner.',
                );
              notify('Cost centre saved successfully');
            }}
            addCampus={() => campusApi.reload()}
            procurementCreateRequest={procurementCreateRequest}
            onProcurementSectionChange={setProcurementSection}
            workflowCreateRequest={workflowCreateRequest}
            saveDepartment={saveDepartment}
            campusDetails={campusDetails}
            saveCampusDetails={async (name, details) => {
              const existing = campusApi.records.find((item) => item.name === name);
              const payload = campusSavePayload(name, details);
              const saved = await request<CampusApiRecord>(
                existing ? `/api/campuses/${existing.id}/` : '/api/campuses/',
                {
                  method: existing ? 'PATCH' : 'POST',
                  body: JSON.stringify(payload),
                },
              );
              campusApi.setRecords((records) =>
                existing
                  ? records.map((campus) => (campus.id === existing.id ? saved : campus))
                  : [...records, saved],
              );
              notify('Campus saved successfully');
            }}
            onSystemSettingsSaved={notify}
            onSupportReplySent={() => {
              setPage('Support & activity');
              notify('Response sent successfully');
            }}
          />
        )}
        <footer>
          Greenhill Schools <span>Procurement Management System</span>
        </footer>
      </main>
    </AppShell>
  );
}
